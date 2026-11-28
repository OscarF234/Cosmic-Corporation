import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { departmentById, previousDepartmentById, planetById, RULES } from '../src/cosmic/data.js';
import { PROGRESSION, migrateProductLevel } from '../src/cosmic/progression.js';
import { planetPreparations, breakthroughIndex } from '../src/cosmic/campaign.js';
import { captureCosmicSave, restoreCosmicSave, validateCosmicSave } from '../src/cosmic/save.js';
import { ownWorld, ownDepartment } from './helpers/cosmic-fixtures.js';

function prepare(simulation, requirements) {
    for (const r of requirements) {
        ownWorld(simulation, r.planet);
        if (r.fleet) { simulation.planets[r.planet].transport = r.fleet; continue; }
        ownDepartment(simulation, r.planet, r.department);
        const d = simulation.planets[r.planet].departments[r.department];
        if (r.level) d.value = Math.max(d.value, r.level);
        if (r.mastery) {
            d.value = Math.max(d.value, departmentById[r.department].catalog[breakthroughIndex(r.department, r.mastery - 1)].unlockLevel);
            d.mastery = r.mastery;
        }
    }
}

test('cash alone cannot skip the Venus chapter or the Mars preparation for Europa', () => {
    const s = new CosmicSimulation();
    s.money = 1e30;
    assert.equal(s.buyPlanet('mars'), false);
    assert.equal(s.buyPlanet('europa'), false);
    assert.match(s.planetOffer('mars').requirement, /Fresh Picks/);
    s.planets.venus.departments.fruit.value = 100;
    assert.equal(s.buyPlanet('mars'), false, 'Bakery must also develop');
    ownDepartment(s, 'venus', 'bakery');
    s.planets.venus.departments.bakery.value = 75;
    assert.equal(s.buyPlanet('mars'), false, 'Fleet preparation is meaningful');
    s.planets.venus.transport = 5;
    assert.equal(s.buyPlanet('mars'), true);
    prepare(s, planetPreparations.europa.filter(r => !r.mastery));
    assert.equal(s.buyPlanet('europa'), false, 'Three bakery breakthroughs are required');
    const bakery = s.planets.venus.departments.bakery;
    for (let tier = 0; tier < 3; tier++) assert.equal(s.buyBreakthrough('venus', 'bakery'), true);
    assert.equal(bakery.mastery, 3);
    assert.equal(s.buyPlanet('europa'), true);
});

test('Golden Crust is introduced before clothing, and additional systems appear gradually', () => {
    const s = new CosmicSimulation();
    s.money = 1e30;
    assert.equal(s.product('venus', 'fruit').price, .75);
    assert.equal(s.buyDepartment('venus', 'bakery'), false);
    assert.equal(s.departmentVisible('venus', 'clothing'), false);
    assert.equal(s.logisticsVisible('venus'), false);
    assert.equal(s.researchVisible(), false);
    s.planets.venus.departments.fruit.value = 25;
    assert.equal(s.buyDepartment('venus', 'bakery'), true);
    assert.equal(s.logisticsVisible('venus'), true);
    assert.match(s.nextGoal().text, /Golden Crust.*Croissant/);
    assert.equal(s.buyDepartment('venus', 'clothing'), false);
    s.planets.venus.departments.bakery.value = 25;
    assert.equal(s.researchVisible(), true);
});

test('upgrade efficiency falls within a product and improves at the next discovery', () => {
    const s = new CosmicSimulation();
    const costPerUnit = level => s.upgradeCost('venus', 'fruit', 'value', level) / s.product('venus', 'fruit', level).price;
    assert.ok(costPerUnit(74) > costPerUnit(50) * 2);
    assert.ok(costPerUnit(75) < costPerUnit(74));
    assert.ok(s.product('venus', 'fruit', 75).price > s.product('venus', 'fruit', 74).price);
});

test('the Croissant breakthrough revives bakery income without repricing inventory or cargo', () => {
    const s = new CosmicSimulation();
    s.money = 1e30;
    ownDepartment(s, 'venus', 'bakery');
    s.planets.venus.departments.fruit.value = 125;
    s.planets.venus.departments.bakery.value = 74;
    assert.equal(s.buyBreakthrough('venus', 'bakery'), false);
    s.planets.venus.departments.bakery.value = 75;
    s.advance(5);
    const cargo = structuredClone(s.cargo), stock = structuredClone(s.planets.venus.departments.bakery.stock);
    const before = s.product('venus', 'bakery').price;
    const fruit = s.product('venus', 'fruit').price;
    const offer = s.breakthroughOffer('venus', 'bakery');
    assert.equal(offer.product.name, 'Croissant');
    assert.equal(offer.name, 'Artisan ovens');
    assert.ok(before < fruit);
    assert.equal(s.buyBreakthrough('venus', 'bakery'), true);
    assert.equal(s.product('venus', 'bakery').price, before * 4);
    assert.ok(s.product('venus', 'bakery').price > fruit);
    assert.deepEqual(s.cargo, cargo);
    assert.deepEqual(s.planets.venus.departments.bakery.stock, stock);
    assert.equal(s.buyBreakthrough('venus', 'bakery'), false, 'Next tier needs another product');
    const saved = captureCosmicSave(s, 10000), copy = new CosmicSimulation();
    restoreCosmicSave(copy, saved, saved.savedAt);
    assert.equal(copy.planets.venus.departments.bakery.mastery, 1);
    assert.equal(copy.product('venus', 'bakery').price, before * 4);
});

test('engine upgrades past level fifty improve real bottlenecked exports and delivery times', () => {
    const a = new CosmicSimulation(), b = new CosmicSimulation();
    for (const s of [a, b]) {
        s.money = 1e60;
        s.planets.venus.departments.fruit.speed = RULES.maxSpeed;
        s.planets.venus.engine = 150;
    }
    const offer = b.upgradeOffer('venus', null, 'engine');
    assert.ok(offer.after.seconds < offer.before.seconds);
    assert.ok(offer.projectedAfter > offer.projectedBefore);
    assert.equal(b.buyUpgrade('venus', null, 'engine'), true);
    assert.equal(b.planets.venus.engine, 151);
    a.advance(180);
    b.advance(180);
    assert.ok(b.stats.earned > a.stats.earned);
    b.buyUpgrade('venus', null, 'engine', 'max');
    assert.equal(b.planets.venus.engine, 200);
    assert.equal(b.buyUpgrade('venus', null, 'engine'), false);
    assert.ok(b.transport('venus').seconds < a.transport('venus').seconds);
});

test('the previous short curve migrates once with cash, stock, shipments and ownership intact', () => {
    const s = new CosmicSimulation();
    ownWorld(s, 'mars');
    ownDepartment(s, 'venus', 'bakery');
    s.advance(4);
    const saved = captureCosmicSave(s, 10000);
    saved.state.progressionVersion = 2;
    for (const p of Object.values(saved.state.planets)) {
        delete p.engine;
        for (const d of Object.values(p.departments)) delete d.mastery;
    }
    saved.state.planets.venus.departments.bakery.value = 600;
    const original = structuredClone(saved), migrated = validateCosmicSave(saved);
    assert.deepEqual(saved, original);
    const level = migrateProductLevel(600, previousDepartmentById.bakery.catalog, departmentById.bakery.catalog);
    assert.equal(migrated.state.planets.venus.departments.bakery.value, level);
    assert.equal(migrated.state.planets.venus.departments.bakery.mastery, 0);
    assert.equal(migrated.state.planets.venus.engine, 1);
    assert.equal(migrated.state.planets.mars.owned, true);
    assert.deepEqual(migrated.state.cargo, original.state.cargo);
    assert.equal(migrated.state.money, original.state.money);
    assert.deepEqual(validateCosmicSave(migrated), migrated);
});

test('current saves reject impossible breakthroughs and engine levels', () => {
    for (const mutate of [
        d => d.planets.venus.engine = 201,
        d => d.planets.venus.engine = 0,
        d => d.planets.venus.departments.fruit.mastery = 1,
        d => d.planets.venus.departments.bakery.mastery = 99
    ]) {
        const saved = captureCosmicSave(new CosmicSimulation());
        mutate(saved.state);
        assert.throws(() => validateCosmicSave(saved));
    }
});
