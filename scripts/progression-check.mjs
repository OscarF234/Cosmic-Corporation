// Deterministic balance probe, not a player or UI test. Run from the repo root:
// node scripts/progression-check.mjs [minutes, default 60]
import { pathToFileURL } from 'node:url';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, departmentById, research } from '../src/cosmic/data.js';
import { validateCosmicSave, captureCosmicSave } from '../src/cosmic/save.js';

export function runProgressionProbe({ minutes = 60, breadth = true, decisionsEvery = 5 } = {}) {
    const simulation = new CosmicSimulation();
    const milestones = [], snapshots = [], purchases = [];
    const add = (offers, cost, gain, buy, label, startCost = cost) => {
        if (cost > 0 && gain > 1e-9 && Number.isFinite(cost)) offers.push({ cost, startCost, gain, buy, label, payback: cost / gain });
    };

    function decide() {
        for (const config of planets) for (const [id, d] of Object.entries(simulation.planets[config.id].departments)) {
            if (!d.owned) continue;
            if (simulation.breakthroughOffer(config.id, id).canBuy) { simulation.buyBreakthrough(config.id, id); return; }
        }
        if (breadth) {
            const budget = Math.min(simulation.deliveredRate() * 30, simulation.money * .2);
            if (simulation.researchVisible()) for (const tech of research) {
                if (tech.cost <= budget && simulation.buyResearch(tech.id)) return;
            }
        }
        // Follow the same single goal shown to a player, then choose efficient
        // investments within that department. No free levels or starting capital.
        const goal = breadth ? simulation.nextGoal() : { planetId: 'venus', department: 'fruit', kind: 'value' };
        if (goal.kind === 'research') { simulation.buyResearch(goal.research); return; }
        if (goal.kind === 'planet') { simulation.buyPlanet(goal.planetId); return; }
        if (goal.kind === 'department') { simulation.buyDepartment(goal.planetId, goal.department); return; }
        if (goal.kind === 'breakthrough') { simulation.buyBreakthrough(goal.planetId, goal.department); return; }
        if (goal.kind === 'transport') { simulation.buyUpgrade(goal.planetId, null, 'transport'); return; }
        const offers = [];
        for (const config of planets) {
            const state = simulation.planets[config.id];
            if (!state.owned || config.id !== goal.planetId) continue;
            const before = simulation.projected(config.id);
            for (const [id, d] of Object.entries(state.departments)) {
                if (!d.owned || id !== goal.department) continue;
                for (const kind of ['speed', 'value']) {
                    const quote = simulation.upgradeOffer(config.id, id, kind);
                    if (!quote.max) add(offers, quote.cost, quote.projectedAfter - before,
                        () => simulation.buyUpgrade(config.id, id, kind), `${kind}:${config.id}/${id}`);
                }
                // Include the next discovery as an investment, avoiding a policy
                // that overlooks a good reveal because one ordinary level is weak.
                const next = simulation.progress(config.id, id).next;
                if (next) {
                    let cost = 0;
                    for (let level = d.value; level < next.unlockLevel; level++) cost += simulation.upgradeCost(config.id, id, 'value', level);
                    const after = simulation.projected(config.id, { kind: 'value', department: id, level: next.unlockLevel });
                    add(offers, cost, after - before, () => {
                        let bought = false;
                        while (d.value < next.unlockLevel && simulation.buyUpgrade(config.id, id, 'value')) bought = true;
                        return bought;
                    }, `discovery:${config.id}/${id}`, simulation.upgradeCost(config.id, id, 'value', d.value));
                }
            }
            for (const kind of ['transport', 'engine']) {
                const quote = simulation.upgradeOffer(config.id, null, kind);
                if (!quote.max) add(offers, quote.cost, quote.projectedAfter - before,
                    () => simulation.buyUpgrade(config.id, null, kind), `${kind}:${config.id}`);
            }
        }
        offers.sort((a, b) => a.payback - b.payback);
        // Work toward the best investment, buying affordable levels on the way
        // to a discovery instead of waiting to bank its entire bundle cost.
        const best = offers[0];
        if (best && simulation.money >= best.startCost && !best.buy()) throw new Error(`Probe could not buy ${best.label}`);
    }

    for (let second = 0; second <= minutes * 60; second++) {
        if (second % decisionsEvery === 0) {
            const before = simulation.money;
            decide();
            if (simulation.money < before) purchases.push({ second, spent: before - simulation.money });
        }
        for (const event of simulation.drainEvents()) {
            if (['product', 'planet', 'department', 'research', 'milestone', 'breakthrough'].includes(event.kind)) {
                milestones.push({ second, kind: event.kind, planet: event.planetId, department: event.department,
                    product: event.product?.name, research: event.research, name: event.name });
            }
        }
        if (second % 600 === 0) snapshots.push({ minute: second / 60, discoveries: simulation.discoveries.length,
            worlds: Object.values(simulation.planets).filter(p => p.owned).length,
            freshPicks: simulation.product('venus', 'fruit').name, money: Math.round(simulation.money),
            deliveredPerSecond: Math.round(simulation.deliveredRate()) });
        if (second < minutes * 60) simulation.advance(1);
    }
    validateCosmicSave(captureCosmicSave(simulation));
    const gaps = purchases.map((purchase, index) => purchase.second - (purchases[index - 1]?.second ?? 0));
    return { policy: breadth ? 'Follow the campaign goal and reinvest by payback within its department' : 'Fresh Picks only, reinvest by payback',
        decisionsEvery, minutes, milestones, snapshots, purchases,
        activity: { purchaseDecisions: purchases.length,
            longestPurchaseGap: Math.max(0, ...gaps, minutes * 60 - (purchases.at(-1)?.second ?? 0)),
            openingLongestPurchaseGap: Math.max(0, ...gaps.filter((_, i) => purchases[i].second <= 600)) },
        finishedCollections: planets.flatMap(p => Object.entries(simulation.planets[p.id].departments)
            .filter(([id, d]) => d.owned && d.value === departmentById[id].catalog.at(-1).unlockLevel)
            .map(([id]) => `${p.id}/${id}`)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const minutes = Number(process.argv[2] ?? 60);
    if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 480) throw new Error('Choose 1–480 minutes.');
    for (const breadth of [false, true]) {
        const result = runProgressionProbe({ minutes, breadth });
        console.log(`\n${result.policy} (one decision every ${result.decisionsEvery}s)`);
        console.table(result.snapshots);
        console.log('Purchase cadence:', result.activity);
        console.log('First discoveries:', result.milestones.filter(m => m.kind === 'product').slice(0, 8));
        console.log('Expansion:', result.milestones.filter(m => ['planet', 'department', 'milestone'].includes(m.kind)));
        console.log('Completed:', result.finishedCollections);
    }
}
