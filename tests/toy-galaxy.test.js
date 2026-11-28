import test from 'node:test';
import assert from 'node:assert/strict';
import { toys } from '../src/game/data/toys.js';
import { planets, planetById, departmentById } from '../src/cosmic/data.js';
import { CosmicSimulation, freshPlanet } from '../src/cosmic/simulation.js';
import { previousWorldDepartments } from '../src/cosmic/worldMigration.js';
import { ownWorld, ownDepartment } from './helpers/cosmic-fixtures.js';
import { previousDepartmentById } from '../src/cosmic/data.js';
import { migrateProductLevel } from '../src/cosmic/progression.js';
import { captureCosmicSave, validateCosmicSave, restoreCosmicSave } from '../src/cosmic/save.js';

test('home worlds have the requested departments in order, with Earth still headquarters', () => {
    const expected = {
        venus: ['Fresh Picks', 'Golden Crust', 'Aesthetic Attires'],
        mars: ['Primal Cuts', 'Sole Society', 'Crunch Central'],
        europa: ['Cosmic Sips', 'Frost & Freeze', 'Toy Galaxy']
    };
    assert.equal(planetById.earth, undefined);
    for (const [id, names] of Object.entries(expected)) {
        assert.deepEqual(planetById[id].departments.map(type => departmentById[type].name), names);
    }
    assert.equal(new Set(planets.slice(0, 3).flatMap(p => p.departments)).size, 9);
});

test('Toy Galaxy has all fifty requested names in exact order and distinct IDs', () => {
    assert.deepEqual(toys.map(p => p.name), [
        'Rubber Duck', 'Teddy Bear', 'Toy Car', 'Building Blocks', 'Yo-Yo', "Rubik's Cube", 'Toy Train',
        'Action Figure', 'Plush Bunny', 'Remote Control Car', 'LEGO Castle', 'Model Airplane', 'Robot Toy',
        'Dinosaur Figurine', 'RC Helicopter', 'Marble Run', 'Mechanical Dragon', 'Miniature Race Track',
        'Transforming Robot', 'Remote Control Tank', 'Holographic Puzzle', 'Magnetic Levitation Train',
        'Programmable Robot Dog', 'Hoverboard Toy', 'Laser Tag Blaster', 'Hologram Projector',
        'Miniature Space Shuttle', 'Plasma Globe', 'Anti-Gravity Drone', 'Self-Building LEGO City',
        'Clockwork Griffin', 'Enchanted Music Box', 'Phoenix Plushie', 'Floating Crystal Puzzle',
        'Mechanical Unicorn', 'Dragon Egg Hatchery', 'Living Chess Set', 'Pocket Dimension Dollhouse',
        'Miniature Floating Island', 'Celestial Dragon Automaton', 'Stardust Kaleidoscope', 'Nebula Snow Globe',
        'Comet Racing Drone', 'Quantum Puzzle Cube', 'Black Hole Marble Run', 'Galaxy-in-a-Bottle',
        'Time-Traveling Toy Train', 'Singularity Spinning Top', 'Universe Creation Kit', 'Omniverse Playset'
    ]);
    assert.equal(new Set(toys.map(p => p.id)).size, 50);
    assert.ok(toys.every(p => p.category === 'toy' && p.description && p.color && p.shape));
});

test('Toy Galaxy opens on Europa, produces real cargo and can discover its full collection', () => {
    const s = new CosmicSimulation();
    s.money = 1e30;
    assert.equal(s.buyDepartment('europa', 'toy'), false);
    ownWorld(s, 'europa');
    ownDepartment(s, 'europa', 'frost');
    s.planets.europa.departments.frost.value = 75;
    s.planets.europa.departments.beverage.value = 100;
    assert.ok(s.planets.europa.departments.beverage.owned);
    const before = s.money;
    // Use a practical balance when checking exact deductions; 1e30 loses small
    // deductions to floating-point precision.
    s.money = 50000;
    assert.equal(s.departmentCost('europa', 'toy'), 12000);
    assert.equal(s.buyDepartment('europa', 'toy'), true);
    assert.equal(s.money, 38000);
    assert.equal(s.product('europa', 'toy').name, 'Rubber Duck');
    s.advance(4);
    assert.ok(s.cargo.some(c => c.items.some(i => i.department === 'toy' && i.productId === 'rubber-duck')));
    s.money = before;
    s.buyUpgrade('europa', 'toy', 'value', 10);
    assert.equal(s.product('europa', 'toy').name, 'Teddy Bear');
    assert.ok(s.discoveries.includes('toy:teddy-bear'));
    s.buyUpgrade('europa', 'toy', 'value', 'max');
    assert.equal(s.product('europa', 'toy').name, 'Omniverse Playset');
    assert.equal(s.discoveries.filter(key => key.startsWith('toy:')).length, 50);
    const saved = captureCosmicSave(s, 10000), copy = new CosmicSimulation();
    restoreCosmicSave(copy, saved, saved.savedAt);
    assert.deepEqual(copy.capture(), s.capture());
});

function previousLayoutSave() {
    const s = new CosmicSimulation();
    s.money = 12345;
    s.elapsed = 20;
    for (const [id, types] of Object.entries(previousWorldDepartments)) {
        s.planets[id] = freshPlanet({ departments: types }, ['venus', 'mars', 'europa'].includes(id));
        s.planets[id].nextDispatch = 1020;
    }
    s.planets.venus.transport = 3;
    s.planets.mars.transport = 5;
    s.planets.europa.transport = 8;
    const assign = (planet, type, value, speed, quantity, worth) => {
        const d = s.planets[planet].departments[type];
        Object.assign(d, { owned: true, value, speed });
        d.stock = [{ productId: departmentById[type].catalog[0].id, quantity, value: worth }];
    };
    assign('venus', 'beverage', 100, 12, 3, 30);
    assign('mars', 'beverage', 200, 7, 4, 80);
    assign('venus', 'bakery', 100, 15, 10, 50);
    assign('europa', 'bakery', 500, 5, 7, 350);
    assign('europa', 'footwear', 300, 11, 2, 90);
    assign('europa', 'clothing', 250, 9, 2, 180);
    assign('europa', 'frost', 10, 6, 2, 22);
    const item = (department, quantity, value) => ({ department, productId: departmentById[department].catalog[0].id, quantity, value });
    s.cargo = [
        { id: 1, planetId: 'venus', departedAt: 16, arrivesAt: 26,
            items: [item('fruit', 1, 5), item('bakery', 2, 40), item('beverage', 3, 60)] },
        { id: 2, planetId: 'europa', departedAt: 16, arrivesAt: 30,
            items: [item('footwear', 2, 80), item('clothing', 1, 120), item('bakery', 1, 20), item('frost', 1, 45)] }
    ].map(c => ({ ...c, quantity: c.items.reduce((n, i) => n + i.quantity, 0), value: c.items.reduce((n, i) => n + i.value, 0) }));
    s.nextCargoId = 3;
    s.stats.shipped = s.cargo.reduce((n, c) => n + c.quantity, 0);
    s.stats.produced = s.stats.shipped + Object.values(s.planets).flatMap(p => Object.values(p.departments)).flatMap(d => d.stock).reduce((n, lot) => n + lot.quantity, 0);
    const saved = captureCosmicSave(s, 10000);
    saved.state.progressionVersion = 2;
    delete saved.state.worldLayoutVersion;
    return saved;
}

test('previous layout merges best levels and every stock lot without duplicating goods', () => {
    const old = previousLayoutSave(), original = structuredClone(old), updated = validateCosmicSave(old);
    assert.deepEqual(old, original);
    assert.equal(updated.state.worldLayoutVersion, 2);
    const p = updated.state.planets;
    const mapped = (type, level) => migrateProductLevel(level, previousDepartmentById[type].catalog, departmentById[type].catalog);
    assert.equal(p.europa.departments.beverage.value, mapped('beverage', 200));
    assert.equal(p.europa.departments.beverage.speed, 12);
    assert.deepEqual(p.europa.departments.beverage.stock, [{ productId: departmentById.beverage.catalog[0].id, quantity: 7, value: 110 }]);
    assert.equal(p.venus.departments.bakery.value, mapped('bakery', 500));
    assert.equal(p.venus.departments.bakery.speed, 15);
    assert.equal(p.venus.departments.bakery.stock[0].quantity, 17);
    assert.equal(p.venus.departments.bakery.stock[0].value, 400);
    assert.equal(p.mars.departments.footwear.value, mapped('footwear', 300));
    assert.equal(p.venus.departments.clothing.value, mapped('clothing', 250));
    assert.equal(p.venus.transport, 8);
    assert.equal(p.mars.transport, 8);
    assert.deepEqual(p.europa.departments.toy, { owned: false, value: 1, speed: 1, mastery: 0, stock: [] });
    for (const key of ['money', 'stats', 'researched', 'discoveries', 'recent']) assert.deepEqual(updated.state[key], old.state[key]);
    assert.deepEqual(validateCosmicSave(updated), updated);
});

test('reassigned mixed cargo keeps arrival times and pays its exact value once, live and offline', () => {
    const old = previousLayoutSave(), updated = validateCosmicSave(old);
    assert.equal(updated.state.cargo.length, 5);
    assert.equal(new Set(updated.state.cargo.map(c => c.id)).size, 5);
    for (const batch of updated.state.cargo) {
        assert.ok(batch.items.every(i => planetById[batch.planetId].departments.includes(i.department)));
        assert.equal(batch.departedAt, 16);
        assert.equal(batch.arrivesAt, [1, 3].includes(batch.id) ? 26 : 30);
    }
    const live = new CosmicSimulation(), offline = new CosmicSimulation();
    restoreCosmicSave(live, old, old.savedAt);
    live.advance(10);
    restoreCosmicSave(offline, old, old.savedAt + 10000);
    assert.deepEqual(live.capture(), offline.capture());
    assert.equal(live.money, old.state.money + 370);
    live.advance(10);
    assert.equal(live.money, old.state.money + 370);
});

test('layout migration rejects missing old departments, invalid moved stock and unknown layout versions', () => {
    const bad = previousLayoutSave();
    delete bad.state.planets.mars.departments.beverage;
    assert.throws(() => validateCosmicSave(bad));
    const stock = previousLayoutSave();
    stock.state.planets.europa.departments.clothing.stock[0].productId = 'rubber-duck';
    assert.throws(() => validateCosmicSave(stock));
    const future = captureCosmicSave(new CosmicSimulation());
    future.state.worldLayoutVersion = 999;
    assert.throws(() => validateCosmicSave(future));
});
