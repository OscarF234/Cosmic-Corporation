import test from 'node:test';
import assert from 'node:assert/strict';
import { SimulationClock } from '../src/game/simulation/SimulationClock.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';

test('frame and background callbacks share elapsed time without counting it twice', () => {
    let time = 0;
    const steps = [];
    const clock = new SimulationClock({ update: seconds => steps.push(seconds) }, () => time);
    for (let frame = 1; frame <= 60; frame++) {
        time = frame * 1000 / 60;
        clock.advance();
        clock.advance(); // A timer or visibility callback at the same time adds nothing.
    }
    assert.equal(steps.length, 60);
    assert.ok(steps.every(seconds => seconds === 1 / 60));
    time += 1000;
    assert.equal(clock.advance(), true);
    assert.equal(steps.length, 120);
    clock.advance();
    assert.equal(steps.length, 120);
});

test('long timer delays are processed in bounded chunks without losing elapsed time', () => {
    let time = 0;
    let steps = 0;
    const clock = new SimulationClock({ update: () => steps++ }, () => time);
    time = 120000;
    assert.equal(clock.advance(), true);
    assert.equal(steps, 360, 'A wakeup must not process the entire long absence in one call');
    assert.equal(clock.pendingMs, 114000);
    for (let tick = 0; tick < 19; tick++) clock.advance();
    assert.equal(steps, 120 * 60);
    assert.ok(clock.pendingMs < 0.000001);
    assert.equal(clock.advance(), false);
    assert.equal(steps, 120 * 60);
});

test('invalid and backward clock readings cannot add income or count the same time again', () => {
    let time = 0;
    let steps = 0;
    const clock = new SimulationClock({ update: () => steps++ }, () => time);
    time = 1000;
    clock.advance();
    for (const invalid of [NaN, Infinity, -Infinity, 500, 1000]) {
        time = invalid;
        clock.advance();
        assert.equal(steps, 60);
    }
    time = 2000;
    clock.advance();
    assert.equal(steps, 120);
});

test('irregular background wakeups produce the same shop, sales, stock and traffic as visible frames', () => {
    const createSimulation = () => new BusinessSimulation(site, createWarehouseLayout(site.warehouse.width, site.warehouse.height));
    const visible = createSimulation();
    const hidden = createSimulation();
    for (const simulation of [visible, hidden]) {
        simulation.money = 1000;
        simulation.buildSecondStall();
        for (const upgrade of ['product', 'servers', 'workers', 'cashiers']) simulation.buyUpgrade(upgrade);
        simulation.buyUpgrade('product', 1);
        simulation.buyUpgrade('workers', 1);
    }
    let visibleTime = 0, hiddenTime = 0;
    const visibleClock = new SimulationClock(visible, () => visibleTime);
    const hiddenClock = new SimulationClock(hidden, () => hiddenTime);
    for (let frame = 1; frame <= 135 * 60; frame++) {
        visibleTime = frame * 1000 / 60;
        visibleClock.advance();
    }
    for (const wakeup of [1000, 2000, 20000, 45000, 90000, 135000]) {
        hiddenTime = wakeup;
        hiddenClock.advance();
        while (hiddenClock.pendingMs >= 1000 / 60) hiddenClock.advance();
    }
    const snapshot = simulation => ({
        money: simulation.money, sales: simulation.sales, inventories: simulation.stalls.map(stall => stall.operations.inventory),
        customers: simulation.customers.map(person => ({ id: person.id, x: person.x, y: person.y, state: person.state, product: person.product })),
        staff: simulation.employees.map(person => ({ id: person.id, x: person.x, y: person.y, state: person.state })),
        cars: simulation.traffic.cars.map(car => ({ id: car.id, x: car.x, y: car.y, state: car.state })),
        completedTrips: simulation.traffic.completedTrips
    });
    assert.ok(hidden.money > 270, 'The background shop should earn money from real purchases');
    assert.ok(hidden.stalls.every(stall => stall.operations.inventory.delivered > 0), 'Stockers should continue refilling both shelves');
    assert.deepEqual(snapshot(hidden), snapshot(visible));
    assert.ok(hidden.operations.inventory.apples >= 0 && hidden.operations.inventory.apples <= 14);
});
