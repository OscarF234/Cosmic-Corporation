import test from 'node:test';
import assert from 'node:assert/strict';
import { site } from '../src/game/data/site.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { BusinessSimulation, APPLE_PRICE } from '../src/game/simulation/BusinessSimulation.js';
import { setWalkingRoute, followWalkingRoute } from '../src/game/simulation/movement.js';

const layout = createWarehouseLayout(site.warehouse.width, site.warehouse.height);
const createSimulation = () => new BusinessSimulation(site, layout);
const inside = (point, rect, margin = 0) => point.x > rect.x - margin
    && point.x < rect.x + rect.width + margin && point.y > rect.y - margin
    && point.y < rect.y + rect.height + margin;

test('cashiers and servers work behind their counters, with two stockers based in storage', () => {
    const simulation = createSimulation();
    const operations = simulation.operations;
    assert.equal(operations.employees.length, 4);
    assert.equal(operations.cashiers.length, 1);
    assert.equal(operations.servers.length, 1);
    assert.equal(operations.stockers.length, 2);
    for (const [index, cashier] of operations.cashiers.entries()) {
        assert.ok(cashier.x < site.warehouse.x + layout.cashiers[index].x);
        assert.equal(cashier.y, simulation.checkouts[index].payment.y);
    }
    for (const server of operations.servers) assert.ok(server.y < site.warehouse.y + layout.shelf.y);
    for (const worker of operations.stockers) {
        assert.ok(inside({ x: worker.x - site.warehouse.x, y: worker.y - site.warehouse.y }, layout.rooms.storage));
    }
    simulation.checkouts[0].activeCustomerId = 99;
    operations.update(0.05, simulation.checkouts, [true]);
    assert.ok(operations.cashiers[0].working);
    assert.ok(operations.servers[0].working);
});

test('one missing apple starts one restocking trip and the shelf returns to full', () => {
    const simulation = createSimulation();
    const operations = simulation.operations;
    operations.takeApple();
    operations.update(1 / 30, simulation.checkouts, [false]);
    assert.deepEqual(operations.stockers.map(worker => worker.reserved), [1, 0]);
    assert.equal(operations.stockers[0].state, 'toSupplies');
    assert.equal(operations.inventory.apples, 13, 'Apples must arrive with the worker');
    for (let frame = 0; frame < 90 * 30; frame++) {
        operations.update(1 / 30, simulation.checkouts, [false]);
        assert.equal(operations.inventory.apples, 14 + operations.inventory.delivered - operations.inventory.taken);
    }
    assert.equal(operations.inventory.apples, 14);
    assert.equal(operations.inventory.delivered, 1);
    assert.ok(operations.stockers.every(worker => worker.state === 'idle' && worker.reserved === 0));
});

test('stockers split partial loads and catch shortages created during their trips', () => {
    const simulation = createSimulation();
    const operations = simulation.operations;
    for (let apple = 0; apple < 9; apple++) operations.takeApple();
    operations.update(1 / 30, simulation.checkouts, [false]);
    assert.deepEqual(operations.stockers.map(worker => worker.reserved), [6, 3]);
    // More sales during a delivery must produce another trip, without overstocking.
    operations.takeApple();
    operations.takeApple();
    for (let frame = 0; frame < 120 * 30; frame++) {
        operations.update(1 / 30, simulation.checkouts, [false]);
        assert.equal(operations.inventory.apples, 14 + operations.inventory.delivered - operations.inventory.taken);
        const reserved = operations.stockers.reduce((total, worker) => total + worker.reserved, 0);
        assert.ok(operations.inventory.apples + reserved <= operations.inventory.capacity);
    }
    assert.equal(operations.inventory.apples, 14);
    assert.equal(operations.inventory.delivered, 11);
    assert.ok(operations.stockers.every(worker => worker.state === 'idle' && worker.reserved === 0));
});

test('one customer removes exactly one apple, even when checkout remains full', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    const customer = simulation.customers[0];
    simulation.customers = [customer];
    Object.assign(customer, simulation.appleQueuePosition(0), { state: 'shopping', wait: 0 });
    simulation.appleLanes[0].queue = [customer.id];
    simulation.checkouts.forEach(checkout => { checkout.queue = checkout.slots.map((_, index) => 100 + index); });
    for (let frame = 0; frame < 90; frame++) simulation.update(1 / 30);
    assert.equal(customer.hasApple, true);
    assert.equal(customer.state, 'shopping');
    assert.equal(simulation.operations.inventory.apples, 13);
    assert.equal(simulation.operations.inventory.taken, 1);
    simulation.checkouts[0].queue = [];
    simulation.update(1 / 30);
    assert.equal(customer.state, 'toCheckout');
    assert.equal(simulation.operations.inventory.apples, 13);
});

test('an empty shelf pauses collection until a stocker physically delivers apples', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    simulation.operations.inventory.apples = 0;
    const customer = simulation.customers[0];
    simulation.customers = [customer];
    Object.assign(customer, simulation.appleQueuePosition(0), { state: 'shopping', wait: 0 });
    simulation.appleLanes[0].queue = [customer.id];
    for (let frame = 0; frame < 30; frame++) simulation.update(1 / 30);
    assert.equal(customer.hasApple, false);
    assert.equal(customer.serviceProgress, 0);
    assert.equal(simulation.money, 0);
    const phases = new Set();
    let deliveryObserved = false;
    for (let frame = 0; frame < 60 * 30; frame++) {
        const previous = simulation.operations.inventory.delivered;
        simulation.update(1 / 30);
        for (const worker of simulation.operations.stockers) phases.add(worker.state);
        const inventory = simulation.operations.inventory;
        assert.equal(inventory.apples, inventory.delivered - inventory.taken);
        assert.ok(inventory.apples >= 0 && inventory.apples <= inventory.capacity);
        if (inventory.delivered > previous) {
            deliveryObserved = true;
            assert.ok(simulation.operations.stockers.some(worker =>
                worker.state === 'returning' && Math.hypot(worker.x - simulation.operations.deliveryRoute.at(-1).x,
                    worker.y - simulation.operations.deliveryRoute.at(-1).y) < 0.01));
        }
    }
    for (const phase of ['loading', 'toShelf', 'restocking', 'returning', 'idle']) assert.ok(phases.has(phase));
    assert.ok(deliveryObserved);
    assert.equal(simulation.operations.inventory.taken, 1);
    assert.equal(simulation.money, APPLE_PRICE);
});

test('continuous operation conserves stock and stockers avoid walls, stands, counters and crates', () => {
    const simulation = createSimulation();
    const bottom = layout.floor.y + layout.floor.height;
    const right = layout.floor.x + layout.floor.width;
    const crates = [...layout.storageCrates];
    crates.push({ x: right - 54, y: bottom - 37, width: 38, height: 29 });
    const obstacles = [...layout.walls, layout.shelf, ...layout.cashiers, ...crates];
    const collected = new Set();
    for (let frame = 0; frame < 300 * 30; frame++) {
        simulation.update(1 / 30);
        const inventory = simulation.operations.inventory;
        for (const customer of simulation.customers) if (customer.hasApple) collected.add(customer.id);
        assert.equal(inventory.taken, collected.size);
        assert.equal(inventory.apples, 14 + inventory.delivered - inventory.taken);
        assert.ok(inventory.apples >= 0 && inventory.apples <= 14);
        for (const worker of simulation.operations.stockers) {
            const local = { x: worker.x - site.warehouse.x, y: worker.y - site.warehouse.y };
            assert.ok(!obstacles.some(rect => inside(local, rect, 2)),
                `Stocker crossed a fixture at ${JSON.stringify(local)} while ${worker.state}`);
        }
    }
    assert.ok(simulation.operations.inventory.delivered > 0);
    assert.ok(simulation.sales >= 12);
});

test('walking accelerates, follows rounded corners, and stops exactly at the destination', () => {
    const person = { x: 0, y: 0, speed: 72, headingX: 1, headingY: 0, walkTime: 0 };
    setWalkingRoute(person, [{ x: 100, y: 0 }, { x: 100, y: 100 }]);
    assert.ok(person.path.some(point => point.x < 100 && point.y > 0));
    followWalkingRoute(person, 1 / 30);
    assert.ok(person.currentSpeed > 0 && person.currentSpeed < person.speed);
    assert.ok(person.x < person.speed / 30);
    let finished = false;
    for (let frame = 0; frame < 240 && !finished; frame++) {
        const previous = { x: person.x, y: person.y };
        finished = followWalkingRoute(person, 1 / 30);
        assert.ok(Math.hypot(person.x - previous.x, person.y - previous.y) <= person.speed / 30 + 0.001);
    }
    assert.ok(finished);
    assert.equal(person.x, 100);
    assert.equal(person.y, 100);
    assert.equal(person.currentSpeed, 0);
});
