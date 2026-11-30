import {readFileSync,writeFileSync} from 'node:fs';
import {CosmicSimulation,freshPlanet} from '../src/cosmic/simulation.js';
import {departmentById,planetById} from '../src/cosmic/data.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {DISCOVERY_PACING,discoveryTarget} from '../src/cosmic/discoveryPacing.js';
import {economyMoney} from '../src/cosmic/economyFormat.js';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const strategies=read('DISCOVERY_ADDITIVE_RESULTS.json'),campaign=read('DISCOVERY_ADDITIVE_CAMPAIGN.json')[0];
const balanced=strategies.find(r=>r.profile==='balanced'),idle=read('DISCOVERY_ADDITIVE_IDLE_RETURN.json');
const previous=read('DISCOVERY_ROUND_REWARD_CAMPAIGN.json')[0];
for(const run of [...strategies,campaign])if(JSON.stringify(run.configuration.economy)!==JSON.stringify(ECONOMY)
    ||JSON.stringify(run.configuration.pacing)!==JSON.stringify(DISCOVERY_PACING))throw Error('Stale reward simulation');
const time=seconds=>{
    if(seconds===undefined)return 'not reached';const value=Math.round(seconds),h=Math.floor(value/3600),m=Math.floor(value%3600/60),s=value%60;
    return [h?`${h}h`:'',m?`${m}m`:'',s?`${s}s`:''].filter(Boolean).join(' ')||'0s';
};
const product=(run,n)=>run.products.find(p=>p.number===n);
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const catalog=departmentById.fruit.catalog;

// Exact purchase costs are supplied only to isolate this established-factory
// comparison. Measurements use actual loading/outbound/return delivery events.
const sim=new CosmicSimulation();sim.planets.aurora=freshPlanet(planetById.aurora,true);
sim.planets.venus.departments.fruit.value=2699;sim.planets.aurora.departments.bakery.value=1950;
for(const id of ['venus','aurora']){sim.planets[id].transport=2;sim.ensureShips(id);}
const measure=label=>{
    sim.advance(180,{emitEvents:false});sim.drainEvents();sim.advance(600);
    const total={venus:0,aurora:0};
    for(const event of sim.drainEvents())if(event.kind==='delivery')total[event.planetId]+=event.value;
    return {label,verdaraPerSecond:total.venus/600,hearthwynPerSecond:total.aurora/600,ratio:total.venus/total.aurora};
};
const comeback=[measure('Verdara Product 35 / Hearthwyn Product 29')];
sim.money=sim.quote('venus','fruit','level').cost;sim.buyUpgrade('venus','fruit','level');
comeback.push(measure('Verdara discovers Product 36'));
sim.money=sim.quote('aurora','bakery','level',100).cost;sim.buyUpgrade('aurora','bakery','level',100);
comeback.push(measure('Hearthwyn discovers Product 30'));
if(!(comeback[0].ratio<1&&comeback[1].ratio>1.2&&comeback[2].ratio<.5))throw Error('Older-world comeback failed');
writeFileSync('DISCOVERY_ADDITIVE_COMEBACK.json',JSON.stringify(comeback,null,2));
const later=balanced.products.filter(p=>p.number>=21).map(p=>p.gap);
const lines=[
    '# Discovery inflation rebalance',
    '',
    'Current candidate, 30 November 2026. This supersedes the whole-number multiplicative reward revision. No UI layout, artwork, effects, camera or shipping mechanics changed.',
    '',
    '## What caused the inflation',
    '',
    'The previous list ×2, ×3, ×4 ... ×50 multiplied together into 50! (about 3.04e64) extra profit. Prices were raised to match. A linear list of individual rewards therefore produced factorial growth in both income and costs.',
    '',
    'Extra discovery bonuses now add above a single ×1 baseline: Product 2 adds +1, Product 3 adds +2, and so on. The final extra multiplier is 1 + 1 + 2 + ... + 49 = ×1,226. This is a stacking rule, not a hard cap. Catalog profitBonus stores the contribution, discoveryProfitMultiplier the total, and profitMultiplier the true before/after ratio. Per-product overrides remain supported.',
    '',
    '| Product | Added bonus | Total extra profit | Actual extra discovery jump |',
    '|---|---:|---:|---:|',
    ...[2,3,5,10,20,30,40,50].map(n=>{const p=catalog[n-1];return `| ${n} | +${p.profitBonus} | ×${p.discoveryProfitMultiplier} | ×${p.profitMultiplier.toFixed(3)} |`;}),
    '',
    'Ordinary product-value growth and major level milestones remain separate multipliers applied once. Late additive rewards contribute a smaller percentage of the accumulated pool, while regular product discoveries still substantially improve sale value. Previews and announcements use the actual marginal ratio rather than presenting a contribution as a multiplier.',
    '',
    `Product Level costs were rebudgeted and refined against actual shipping receipts. The last ordinary price anchor fell from 1.45e86 to ${DISCOVERY_PACING.levelCostAnchors.at(-1)[1].toExponential(3)}. Prices still rise geometrically between fixed anchors and never reset at discoveries. Expansion base cost fell from 1e16 to 1e14 to follow the smaller economy. Industry value scaling and all product/return gates are unchanged; Hearthwyn still requires Verdara level 300 and $15M. Packaging retains ten fixed investment milestones, with costs derived from the smaller revenue factors.`,
    '',
    '## Actual first-world pacing',
    '',
    'Fresh start, no temporary boosts or prestige, real cargo cycles and spendable currency only after delivery. Targets are discovery intervals, not elapsed-time unlock timers. Balanced play buys levels and occasional packaging milestones.',
    '',
    '| Product | Target interval | Simulated interval | Difference | Elapsed |',
    '|---|---:|---:|---:|---:|',
    ...balanced.products.map(p=>{const target=discoveryTarget(p.number),goal=(target.minimum+target.maximum)/2;
        return `| ${p.number} | ${time(goal)} | ${time(p.gap)} | ${p.gap>=goal?'+':'−'}${time(Math.abs(p.gap-goal))} | ${time(p.second)} |`;}),
    '',
    `Balanced Product 10: ${time(product(balanced,10).second)}. Products 21–50: median interval ${time(median(later))}, range ${time(Math.min(...later))}–${time(Math.max(...later))}. Targets are not all met: Banana is faster than fifteen seconds, Product 3 takes thirty-nine seconds, and some late waits exceed twenty minutes. These are playtesting candidates rather than a claim of exact pacing.`,
    '',
    '| Strategy | Product 10 | Product 20 | Product 50 | Median purchase gap | Longest purchase gap |',
    '|---|---:|---:|---:|---:|---:|',
    ...strategies.map(r=>`| ${r.profile} | ${time(product(r,10)?.second)} | ${time(product(r,20)?.second)} | ${time(product(r,50)?.second)} | ${time(r.purchaseGapMedian)} | ${time(r.longestPurchaseGap)} |`),
    '',
    'The level-only policy leaves logistics underdeveloped and does not complete the collection within twenty-four hours. Packaging investment improves actual receipts. Balanced play and casual five-minute check-ins remain viable. Active policies buy at most fourteen individually priced levels per second; casual visits last twenty-four seconds. No theoretical production income is credited as currency.',
    '',
    '## Expansion and older planets',
    '',
    `The new twelve-hour campaign owns ${campaign.final.planets} production planets. At four hours it owns ${1+campaign.expansions.filter(p=>p.second<=14400).length}, compared with ${previous.expansions.length+1} in the previous inflated four-hour run. Shared corporation income can accelerate first-world discoveries. New-world catch-up bursts still occur; this revision does not validate all thirty worlds or repeated prestige runs.`,
    '',
    '| Planet unlocked | Actual elapsed |',
    '|---|---:|',
    ...campaign.expansions.map(p=>`| ${planetById[p.planet].name} | ${time(p.second)} |`),
    '',
    '| Observation | Actual delivered income / second | Earlier worlds’ income share |',
    '|---|---:|---:|',
    ...[3600,14400,28800,43200].map(second=>{const p=campaign.snapshots.reduce((best,s)=>Math.abs(s.second-second)<Math.abs(best.second-second)?s:best);
        return `| ${time(p.second)} | ${economyMoney(p.deliveredRate)} | ${(p.olderIncomeShare*100).toFixed(1)}% |`;}),
    '',
    'Controlled comeback: two ships per established factory, three minutes settling and ten minutes of delivery receipts per observation. Exact upgrade costs are supplied to isolate the reward; this is not a fresh-start timeline. Existing cargo is not repriced by the purchases.',
    '',
    '| Scenario | Verdara / second | Hearthwyn / second | Verdara / Hearthwyn |',
    '|---|---:|---:|---:|',
    ...comeback.map(p=>`| ${p.label} | ${economyMoney(p.verdaraPerSecond)} | ${economyMoney(p.hearthwynPerSecond)} | ${p.ratio.toFixed(2)} |`),
    '',
    'Independent major-level milestone comeback tests and return quests are preserved. An older world can lead again without remaining permanently optimal.',
    '',
    '## Offline progress, saves and validation',
    '',
    `A Product-20 factory earns ${economyMoney(idle.earned)} over eight hours away, enough for ${idle.availableLevels} further levels at current prices. Reloading the checkpoint grants ${economyMoney(idle.duplicatePayout)} again. Actual live/offline transportation, boost durations and lifetime/prestige discovery tracking are preserved.`,
    '',
    'No save reset: reached levels derive the new bonus from the catalog. Already-earned cash, manufactured stock, in-flight cargo, lifetime collections, permanent benefits and purchased logistics are retained. An inflation-era bank can therefore still buy unusually many cheaper upgrades; this change does not silently remove earned funds. Fresh-start timing does not apply immediately to such balances.',
    '',
    'The production build passes. The full suite reports 373 passing tests and two failures in cosmic-map-scene.test.js: its scene harness does not supply cargoFlightPoint. Neither the map scene nor its harness was modified in this progression task. Progression checks cover additive stacking across all thirty catalogs, true marginal rewards, custom overrides, finite values, smooth costs, exact purchases, delivery comebacks, saves, prestige and offline/live equivalence.',
    '',
    'Configuration: src/cosmic/economyConfig.js and src/cosmic/discoveryPacing.js. Catalog formula: src/cosmic/progression.js. Fixed anchor interval budgets were scaled by the new/previous cumulative reward ratio, then refined through actual balanced shipping simulations. No discovery timers were introduced. Simulations are balancing tools, not substitutes for playtesting.',
    '',
    'Reproduce:',
    '',
    '```powershell',
    'node scripts/discovery-pacing.mjs 24 --out=DISCOVERY_ADDITIVE_RESULTS.json',
    'node scripts/discovery-pacing.mjs 12 --profile=balanced --campaign --out=DISCOVERY_ADDITIVE_CAMPAIGN.json',
    'node scripts/discovery-idle-return.mjs --out=DISCOVERY_ADDITIVE_IDLE_RETURN.json',
    'node scripts/discovery-reward-report.mjs',
    'npm.cmd test',
    'npm.cmd run build-nolog',
    '```',
    ''
];
writeFileSync('DISCOVERY_REWARD_REPORT.md',lines.join('\n'));
console.log(JSON.stringify({comeback,medianLaterGap:median(later)},null,2));
