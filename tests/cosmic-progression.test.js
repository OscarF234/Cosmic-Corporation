import test from 'node:test';
import assert from 'node:assert/strict';
import { ownWorld, ownDepartment } from './helpers/cosmic-fixtures.js';
import { frost, frostDepartment } from '../src/game/data/frost.js';
import { toyDepartment } from '../src/game/data/toys.js';
import { departments } from '../src/game/data/departments.js';
import { PROGRESSION, discoveryLevel, progressionCatalog, productionRate, migrateProductLevel } from '../src/cosmic/progression.js';
import { CosmicSimulation, freshPlanet } from '../src/cosmic/simulation.js';
import { previousWorldDepartments } from '../src/cosmic/worldMigration.js';
import { planets, research, departmentById, legacyDepartmentById } from '../src/cosmic/data.js';
import { captureCosmicSave, restoreCosmicSave, validateCosmicSave, migrateLegacy } from '../src/cosmic/save.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { captureSave } from '../src/game/simulation/saveGame.js';

test('Frost & Freeze has fifty distinct products in the requested discovery order', () => {
    assert.equal(frostDepartment.name, 'Frost & Freeze');
    assert.equal(frost.length, 50);
    assert.equal(new Set(frost.map(p => p.id)).size, 50);
    assert.equal(frost[0].name, 'Ice Cubes');
    assert.equal(frost[19].name, 'Ice Cream Cake');
    assert.equal(frost[29].name, 'Frozen Dragon Egg');
    assert.equal(frost[39].name, "Titan's Frozen Feast");
    assert.equal(frost[49].name, 'Eternal Cosmos Parfait');
    assert.ok(frost.every(p => p.description && p.shape && /^#[\da-f]{6}$/i.test(p.color)));
});

test('discovery gaps stay bounded throughout each fifty-product collection', () => {
    for (const department of [...departments, frostDepartment, toyDepartment]) {
        const catalog = progressionCatalog(department.catalog);
        assert.equal(catalog.length, 50);
        assert.equal(catalog.at(-1).unlockLevel, 4800);
        for (let i = 1; i < catalog.length; i++) {
            const gap = catalog[i].unlockLevel - catalog[i - 1].unlockLevel;
            assert.ok(gap > 0 && gap <= 150);
            assert.equal(catalog[i].id, department.catalog[i].id);
            assert.equal(catalog[i].multiplier, PROGRESSION.productGrowth ** i);
        }
    }
});

test('the production curve rewards every level without exponential late-game acceleration', () => {
    assert.equal(productionRate(1), .7);
    for (let level = 2; level <= 50; level++) assert.ok(productionRate(level) > productionRate(level - 1));
    assert.ok(productionRate(50) > 30 && productionRate(50) < 40);
    assert.ok(productionRate(22) / productionRate(21) < productionRate(21) / productionRate(20));
});

test('old value levels migrate without changing discovered product or skipping the next one', () => {
    for (const department of [...departments, frostDepartment, toyDepartment]) {
        const old = department.catalog, updated = progressionCatalog(old);
        for (let level = 1; level <= old.at(-1).unlockLevel; level++) {
            const mapped = migrateProductLevel(level, old, updated);
            assert.equal(updated.findLastIndex(p => p.unlockLevel <= mapped), old.findLastIndex(p => p.unlockLevel <= level));
        }
        assert.equal(migrateProductLevel(old.at(-1).unlockLevel, old, updated), discoveryLevel(49));
        assert.deepEqual(old.map(p => p.id), updated.map(p => p.id));
    }
});

test('Europa opens Cosmic Sips first and Frost & Freeze for $3,600', () => {
    const s = new CosmicSimulation();
    s.money = 200000;
    assert.equal(s.buyDepartment('europa', 'frost'), false);
    assert.equal(ownWorld(s,'europa'), true);
    assert.deepEqual(Object.keys(s.planets.europa.departments), ['beverage', 'frost', 'toy']);
    assert.equal(s.planets.europa.departments.beverage.owned, true);
    assert.equal(s.planets.europa.departments.frost.owned, false);
    s.planets.europa.departments.beverage.value = 50;
    assert.equal(s.departmentCost('europa', 'frost'), 3600);
    const before = s.money;
    assert.equal(s.buyDepartment('europa', 'frost'), true);
    assert.equal(s.money, before - 3600);
    assert.equal(s.product('europa', 'frost').name, 'Ice Cubes');
    assert.ok(s.discoveries.includes('frost:ice-cubes'));
    assert.equal(s.buyDepartment('europa', 'frost'), false);
    assert.equal(s.buyDepartment('venus', 'frost'), false);
});

test('Frost & Freeze produces, ships, reveals intermediate products and survives offline restore', () => {
    const s = new CosmicSimulation();
    s.money = 1e30;
    ownWorld(s,'europa');
    ownDepartment(s,'europa','frost');
    s.advance(4);
    const cargo = s.cargo.find(c => c.planetId === 'europa');
    assert.ok(cargo.items.some(i => i.department === 'frost' && i.productId === 'ice-cubes'));
    const manufacturedValue = structuredClone(cargo);
    s.buyUpgrade('europa', 'frost', 'value', 10);
    assert.equal(s.product('europa', 'frost').name, 'Vanilla Ice Cream');
    assert.ok(s.discoveries.includes('frost:vanilla-ice-cream'));
    assert.deepEqual(s.cargo.find(c => c.planetId === 'europa'), manufacturedValue);
    const saved = captureCosmicSave(s, 10000), restored = new CosmicSimulation();
    restoreCosmicSave(restored, saved, 130000);
    s.advance(120);
    s.drainEvents();
    assert.deepEqual(restored.capture(), s.capture());
    assert.ok(s.recent.some(r => r.planets.europa > 0));
});

test('all three busy Europa departments receive cargo capacity', () => {
    const s = new CosmicSimulation();
    s.money = 1e30;
    ownWorld(s,'europa');
    for (const id of Object.keys(s.planets.europa.departments)) {
        ownDepartment(s,'europa',id);
        s.buyUpgrade('europa', id, 'speed', 'max');
    }
    s.advance(4);
    const cargo = s.cargo.find(c => c.planetId === 'europa');
    assert.ok(Math.abs(cargo.quantity - s.transport('europa').capacity) < 1e-8);
    assert.deepEqual(new Set(cargo.items.map(i => i.department)), new Set(['beverage', 'frost', 'toy']));
    for (const id of Object.keys(s.planets.europa.departments)) assert.ok(s.planets.europa.departments[id].stock.length > 0);
});

test('Frost collection can reach its final product, remember all fifty names and save', () => {
    const s = new CosmicSimulation();
    s.money = 1e30;
    ownWorld(s,'europa');
    ownDepartment(s,'europa','frost');
    assert.equal(s.buyUpgrade('europa', 'frost', 'value', 'max'), true);
    assert.equal(s.product('europa', 'frost').name, 'Eternal Cosmos Parfait');
    assert.equal(s.discoveries.filter(key => key.startsWith('frost:')).length, 50);
    assert.equal(s.progress('europa', 'frost').next, null);
    assert.equal(s.buyUpgrade('europa', 'frost', 'value'), false);
    s.advance(20);
    validateCosmicSave(captureCosmicSave(s));
});

function previousCosmicSave() {
    const s = new CosmicSimulation();
    s.money = 1e8;
    for (const [id, types] of Object.entries(previousWorldDepartments)) {
        s.planets[id] = freshPlanet({ departments: types.filter(type => type !== 'frost') }, ['venus', 'europa'].includes(id));
    }
    s.advance(4);
    const file = captureCosmicSave(s, 10000);
    delete file.state.progressionVersion;
    delete file.state.worldLayoutVersion;
    file.state.planets.venus.departments.fruit.value = 1475;
    file.state.planets.europa.departments.footwear.value = 6500;
    file.state.discoveries.push('fruit:crystal-grape');
    file.state.discoveries.push(`footwear:${legacyDepartmentById.footwear.catalog.at(-1).id}`);
    file.state.planets.venus.departments.fruit.stock.push({ productId: 'apple', quantity: 2, value: 10 });
    file.state.stats.produced += 2;
    return file;
}

test('old cosmic saves migrate once, preserve product identity and retain manufactured cash values', () => {
    const old = previousCosmicSave(), original = structuredClone(old);
    const updated = validateCosmicSave(old);
    assert.deepEqual(old, original, 'Import must not mutate the original backup');
    assert.equal(updated.state.progressionVersion, 3);
    assert.equal(updated.state.planets.europa.departments.frost.owned, false);
    assert.equal(updated.state.planets.venus.departments.fruit.value, 1200);
    assert.equal(updated.state.planets.mars.departments.footwear.value, 4800);
    for (const key of ['money', 'researched', 'discoveries', 'stats', 'recent']) assert.deepEqual(updated.state[key], old.state[key]);
    assert.equal(updated.state.cargo.reduce((n, c) => n + c.value, 0), old.state.cargo.reduce((n, c) => n + c.value, 0));
    assert.deepEqual(updated.state.cargo.map(c => c.arrivesAt), old.state.cargo.map(c => c.arrivesAt));
    assert.deepEqual(updated.state.planets.venus.departments.fruit.stock, old.state.planets.venus.departments.fruit.stock);
    assert.deepEqual(validateCosmicSave(updated), updated, 'Second validation must not reapply migration');
    const s = new CosmicSimulation();
    restoreCosmicSave(s, old, old.savedAt);
    assert.equal(s.product('venus', 'fruit').name, 'Crystal Grape');
    assert.equal(s.product('mars', 'footwear').id, legacyDepartmentById.footwear.catalog.at(-1).id);
    validateCosmicSave(captureCosmicSave(s));
});

test('old corrupt levels and current saves missing departments cannot be hidden by migration', () => {
    for (const level of [-1, 1.5, 6501, Infinity]) {
        const file = previousCosmicSave();
        file.state.planets.venus.departments.fruit.value = level;
        assert.throws(() => validateCosmicSave(file));
    }
    const current = captureCosmicSave(new CosmicSimulation());
    delete current.state.planets.europa.departments.frost;
    assert.throws(() => validateCosmicSave(current));
    const missingOld = previousCosmicSave();
    delete missingOld.state.planets.europa.departments.bakery;
    assert.throws(() => validateCosmicSave(missingOld));
    const future = captureCosmicSave(new CosmicSimulation());
    future.state.progressionVersion = 999;
    assert.throws(() => validateCosmicSave(future));
});

test('archived factory import translates later products to the active curve', async () => {
    const old = new BusinessSimulation(site, createWarehouseLayout(site.warehouse.width, site.warehouse.height));
    old.stalls[0].upgradeLevels.product = 3500;
    const s = await migrateLegacy(captureSave(old));
    assert.equal(s.product('venus', 'fruit').id, old.getProduct(0).id);
    assert.equal(s.planets.venus.departments.fruit.value, departmentById.fruit.catalog[34].unlockLevel);
    assert.equal(s.planets.europa.departments.frost.owned, false);
    validateCosmicSave(captureCosmicSave(s));
});

test('prestige requires the new economic milestone and cannot award runaway charter bonuses', () => {
    const s = new CosmicSimulation();
    s.money = 1e30;
    ownWorld(s,'mars');
    ownWorld(s,'europa');
    for (const tech of research.filter(r => !r.galaxy)) assert.equal(s.buyResearch(tech.id), true);
    for (const config of planets) ownWorld(s, config.id);
    s.stats.earned = s.stats.runEarned = PROGRESSION.prestigeMinEarned - 1;
    assert.equal(s.prestigeOffer().ready, false);
    s.stats.earned = s.stats.runEarned = PROGRESSION.prestigeMinEarned;
    assert.equal(s.prestigeOffer().ready, true);
    assert.equal(s.prestigeOffer().reward, 3);
    assert.ok(s.prestigeOffer().requirement.includes('$100B'));
    s.stats.earned = s.stats.runEarned = 1e30;
    assert.equal(s.prestigeOffer().reward, 25);
    assert.equal(s.prestige(), true);
    assert.equal(s.charters, 25);
    assert.equal(s.bonuses().value, 4 * 1.6 * 1.2 * 2);
    validateCosmicSave(captureCosmicSave(s));
});
