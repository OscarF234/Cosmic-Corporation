import test from 'node:test';
import assert from 'node:assert/strict';
import { site } from '../src/game/data/site.js';
import { getParkingSpots } from '../src/game/data/parking.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { APPLE_PRICE, BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';

const layout = createWarehouseLayout(site.warehouse.width, site.warehouse.height);
const createSimulation = () => new BusinessSimulation(site, layout);
const contains = (point, rect, margin = 0) => point.x > rect.x - margin
    && point.x < rect.x + rect.width + margin && point.y > rect.y - margin
    && point.y < rect.y + rect.height + margin;

test('opening keeps one staffed stall and starts twelve new customers per minute', () => {
    const simulation = createSimulation();
    assert.equal(simulation.checkouts.length, 1);
    assert.equal(simulation.appleLanes.length, 1);
    assert.equal(simulation.operations.cashiers.length, 1);
    assert.equal(simulation.operations.servers.length, 1);
    assert.equal(simulation.customers.length, 1);
    for (let frame = 0; frame < 38; frame++) simulation.update(0.05);
    assert.equal(simulation.traffic.nextId, 1, 'A new car arrived before the opening delay');
    for (let frame = 0; frame < 4; frame++) simulation.update(0.05);
    assert.equal(simulation.traffic.nextId, 2);
    for (let frame = 0; frame < 1158; frame++) simulation.update(0.05);
    assert.equal(simulation.traffic.nextId, 13, 'Expected twelve new arrivals plus the parked opening shopper');
});

test('customers walk from parked cars to the entrance without crossing other cars', () => {
    const simulation = createSimulation();
    const spots = getParkingSpots(site);
    assert.equal(simulation.arrivals.length, 24);
    assert.equal(new Set(spots.map(spot => spot.id)).size, 24);
    for (const arrival of simulation.arrivals) {
        assert.deepEqual(arrival.route.at(-1), simulation.entrance);
        assert.ok(contains(arrival.route[0], site.parking));
        for (let index = 1; index < arrival.route.length; index++) {
            const from = arrival.route[index - 1];
            const to = arrival.route[index];
            assert.ok(from.x === to.x || from.y === to.y, `Diagonal parking route ${arrival.id}`);
            const length = Math.hypot(to.x - from.x, to.y - from.y);
            for (let step = 0; step <= length; step++) {
                const point = { x: from.x + (to.x - from.x) * step / (length || 1),
                    y: from.y + (to.y - from.y) * step / (length || 1) };
                assert.ok(!spots.some(spot => contains(point, { ...spot.car, width: 16, height: 30 }, 2)));
            }
        }
    }
    for (const customer of simulation.customers) {
        assert.equal(customer.x, customer.arrival.route[0].x);
        assert.equal(customer.y, customer.arrival.route[0].y);
    }
});

test('customers shop, queue, pay once, and return to parking without crossing fixtures or walls', () => {
    const simulation = createSimulation();
    const first = simulation.customers[0];
    const phases = new Set();
    const paid = new Set();
    const obstacles = [...layout.walls, layout.shelf, ...layout.cashiers];
    let firstSaleTime = null;
    for (let frame = 0; frame < 120 * 30; frame++) {
        const previousSales = simulation.sales;
        simulation.update(1 / 30);
        phases.add(first.state);
        assert.equal(simulation.money, simulation.sales * APPLE_PRICE);
        assert.ok(simulation.customers.length <= 24);
        let newPayments = 0;
        for (const customer of simulation.customers) {
            if (customer.hasPaid && !paid.has(customer.id)) {
                assert.equal(customer.state, 'leaving');
                assert.ok(customer.hasApple);
                paid.add(customer.id);
                newPayments++;
            }
            const local = { x: customer.x - site.warehouse.x, y: customer.y - site.warehouse.y };
            assert.ok(!obstacles.some(rect => contains(local, rect, 2)),
                `Customer ${customer.id} crossed a fixture at ${JSON.stringify(local)}`);
            assert.ok(!contains(local, layout.rooms.storage), 'Customer entered storage');
            if (customer.state !== 'leaving') assert.equal(customer.hasPaid, false);
        }
        assert.equal(simulation.sales - previousSales, newPayments);
        if (simulation.sales && firstSaleTime === null) firstSaleTime = frame / 30;
        for (const checkout of simulation.checkouts) {
            assert.ok(checkout.queue.length <= checkout.slots.length);
            assert.equal(new Set(checkout.queue).size, checkout.queue.length);
            for (const id of checkout.queue) {
                assert.ok(simulation.customers.some(customer => customer.id === id && customer.checkout === checkout));
            }
        }
    }
    for (const state of ['arriving', 'toApples', 'appleQueued', 'shopping', 'toCheckout', 'queued',
        'toRegister', 'checkingOut', 'leaving', 'gone']) {
        assert.ok(phases.has(state), `First customer never reached ${state}`);
    }
    assert.ok(firstSaleTime < 30, `First sale took ${firstSaleTime}s`);
    assert.ok(simulation.sales >= 5);
    assert.ok(!simulation.customers.includes(first));
    assert.equal(simulation.saleEvents.length, simulation.sales);
    assert.equal(new Set(simulation.saleEvents.map(event => event.customerId)).size, simulation.sales);
});

test('a full checkout makes shoppers wait and resume when a place opens', () => {
    const simulation = createSimulation();
    const customer = simulation.customers[0];
    customer.state = 'shopping';
    customer.wait = 0;
    Object.assign(customer, simulation.appleQueuePosition(0));
    customer.service = 'apples';
    simulation.appleLanes[0].queue = [customer.id];
    simulation.checkouts.forEach(checkout => { checkout.queue = checkout.slots.map((_, index) => 100 + index); });
    simulation.update(0.05);
    assert.equal(customer.state, 'shopping');
    assert.equal(customer.serviceProgress, 1);
    assert.deepEqual(simulation.appleLanes[0].queue, [customer.id]);
    assert.equal(simulation.money, 0);
    simulation.checkouts[0].queue = [];
    simulation.update(0.05);
    assert.equal(customer.state, 'toCheckout');
    assert.equal(customer.checkout, simulation.checkouts[0]);
    assert.ok(customer.hasApple);
    assert.equal(simulation.appleLanes[0].queue.length, 0);
    assert.equal(customer.service, null);
});

test('apple customers stand in order and only the front customer collects an apple', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    simulation.spawnCustomer();
    const [first, second] = simulation.customers;
    simulation.appleLanes[0].queue = [first.id, second.id];
    for (const [index, customer] of simulation.customers.entries()) {
        Object.assign(customer, simulation.appleQueuePosition(index), { state: 'appleQueued' });
    }
    simulation.update(0.1);
    assert.equal(first.state, 'shopping');
    assert.equal(first.service, 'apples');
    assert.equal(first.serviceProgress, 0);
    let previous = first.serviceProgress;
    for (let frame = 0; frame < 5; frame++) {
        simulation.update(0.1);
        assert.ok(first.serviceProgress > previous && first.serviceProgress < 1);
        previous = first.serviceProgress;
        assert.equal(second.state, 'appleQueued');
        assert.equal(second.service, null);
        assert.equal(second.serviceProgress, 0);
        assert.equal(second.hasApple, false);
        assert.equal(Math.hypot(second.x - first.x, second.y - first.y), 22);
    }
    while (!first.hasApple) simulation.update(0.05);
    assert.equal(first.state, 'toCheckout');
    assert.equal(first.service, null);
    assert.deepEqual(simulation.appleLanes[0].queue, [second.id]);
    for (let frame = 0; frame < 20; frame++) simulation.update(0.05);
    assert.equal(second.state, 'shopping');
    assert.equal(second.x, simulation.appleLanes[0].x);
    assert.equal(second.y, simulation.appleLanes[0].y);
    assert.ok(second.serviceProgress > 0 && second.serviceProgress < 1);
});

test('customers stay still at the register during checkout, then walk around the table end', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    simulation.spawnCustomer();
    const [first, second] = simulation.customers;
    const checkout = simulation.checkouts[0];
    checkout.queue = [first.id, second.id];
    for (const [index, customer] of simulation.customers.entries()) {
        Object.assign(customer, {
            ...simulation.checkoutQueuePosition(checkout, index), checkout,
            state: 'queued', hasApple: true, wait: 1.4
        });
    }
    simulation.update(0.1);
    assert.equal(first.state, 'toRegister');
    assert.equal(checkout.activeCustomerId, first.id);
    for (let frame = 0; frame < 100 && first.state !== 'checkingOut'; frame++) {
        simulation.update(0.05);
        assert.equal(simulation.money, 0);
        assert.equal(second.state, 'queued');
        assert.equal(second.service, null);
    }
    assert.equal(first.state, 'checkingOut');
    assert.equal(first.x, checkout.entry.x);
    assert.equal(first.y, checkout.entry.y);
    assert.notEqual(checkout.y, checkout.entry.y);
    assert.equal(checkout.entry.x, checkout.payment.x);
    let previous = 0;
    const paymentX = first.x;
    const paymentY = first.y;
    for (let frame = 0; frame < 7; frame++) {
        simulation.update(0.1);
        assert.equal(simulation.money, 0);
        assert.equal(first.service, 'checkout');
        assert.ok(first.serviceProgress > previous && first.serviceProgress < 1);
        previous = first.serviceProgress;
        assert.equal(first.x, paymentX);
        assert.equal(first.y, paymentY);
        assert.equal(first.walking, false);
        assert.equal(second.service, null);
        assert.equal(second.serviceProgress, 0);
    }
    while (!first.hasPaid) simulation.update(0.05);
    assert.equal(simulation.money, APPLE_PRICE);
    assert.equal(first.service, null);
    assert.equal(second.hasPaid, false);
    assert.equal(first.x, checkout.payment.x);
    assert.equal(first.y, checkout.payment.y);
    assert.equal(checkout.activeCustomerId, null);
    assert.deepEqual(first.route.slice(0, checkout.exit.length), checkout.exit);
    assert.equal(first.route[0].x, first.x);
    assert.ok(first.route[0].y < site.warehouse.y + layout.cashiers[0].y);
    assert.ok(first.route[1].x < site.warehouse.x + layout.cashiers[0].x);
    simulation.update(0.05);
    assert.equal(first.x, paymentX);
    assert.ok(first.y < paymentY);
});

test('a completed purchase produces one consumable floating-income event at its payment point', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    const customer = simulation.customers[0];
    simulation.customers = [customer];
    const checkout = simulation.checkouts[0];
    checkout.queue = [customer.id];
    Object.assign(customer, { x: checkout.x, y: checkout.y, checkout, state: 'queued', hasApple: true });
    assert.deepEqual(simulation.drainSaleEvents(), []);
    for (let frame = 0; frame < 200 && !customer.hasPaid; frame++) {
        simulation.update(0.05);
        if (!customer.hasPaid) assert.deepEqual(simulation.drainSaleEvents(), []);
    }
    assert.ok(customer.hasPaid);
    assert.deepEqual(simulation.drainSaleEvents(), [{
        customerId: customer.id, amount: APPLE_PRICE, x: checkout.payment.x, y: checkout.payment.y
    }]);
    assert.deepEqual(simulation.drainSaleEvents(), []);
    for (let frame = 0; frame < 50; frame++) simulation.update(0.05);
    assert.equal(simulation.money, APPLE_PRICE);
    assert.deepEqual(simulation.drainSaleEvents(), []);
});

test('a full apple line fits the store and avoids fixtures', () => {
    const simulation = createSimulation();
    const points = Array.from({ length: 24 }, (_, index) => simulation.appleQueuePosition(index));
    for (const [index, point] of points.entries()) {
        const local = { x: point.x - site.warehouse.x, y: point.y - site.warehouse.y };
        assert.ok(contains(local, layout.rooms.store));
        assert.ok(![layout.shelf, ...layout.walls].some(rect => contains(local, rect, 3)));
        if (index) assert.ok(Math.hypot(point.x - points[index - 1].x, point.y - points[index - 1].y) >= 14);
    }
    assert.equal(new Set(points.map(point => `${point.x},${point.y}`)).size, 24);
});

test('the apple server gives the last apple to the front shopper while the next waits', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    simulation.spawnCustomer();
    simulation.operations.inventory.apples = 1;
    const [first, second] = simulation.customers;
    simulation.appleLanes[0].queue = [first.id, second.id];
    for (const [index, customer] of simulation.customers.entries()) {
        Object.assign(customer, simulation.appleQueuePosition(index), { state: 'appleQueued' });
    }
    simulation.update(0.1);
    assert.equal(first.state, 'shopping');
    assert.ok(simulation.operations.servers[0].working);
    first.wait = 0;
    simulation.update(0.1);
    for (let frame = 0; frame < 12; frame++) simulation.update(0.05);
    assert.equal(simulation.operations.inventory.apples, 0);
    assert.equal(first.hasApple, true);
    assert.equal(second.hasApple, false);
    assert.equal(second.serviceProgress, 0);
    assert.equal(simulation.operations.inventory.taken, 1);
});

test('the starting vertical checkout table has a clear queue and exit', () => {
    const simulation = createSimulation();
    const bottomY = site.warehouse.y + layout.floor.y + layout.floor.height - 4;
    assert.equal(layout.cashiers.length, 1);
    assert.ok(layout.cashiers.every(counter => counter.height > counter.width));
    for (const [index, checkout] of simulation.checkouts.entries()) {
        for (let slot = 0; slot < checkout.slots.length; slot++) {
            const point = simulation.checkoutQueuePosition(checkout, slot);
            assert.ok(point.x > site.warehouse.x + layout.cashiers[index].x + layout.cashiers[index].width);
            assert.equal(point.x, checkout.x);
            assert.equal(point.y, checkout.y + slot * 22);
            assert.ok(point.y <= bottomY - 6, 'Queue must leave clearance from the bottom wall');
        }
        const [tip, left] = checkout.exit;
        assert.equal(tip.x, checkout.payment.x);
        assert.ok(tip.y < site.warehouse.y + layout.cashiers[index].y);
        assert.ok(left.x < site.warehouse.x + layout.cashiers[index].x);
        assert.equal(left.y, tip.y);
        assert.ok(simulation.navigation.findPath(left, simulation.insideEntrance),
            'Checkout exit must reach the corridor and mall entrance through the doorway');
    }
    assert.equal(simulation.checkouts.reduce((total, checkout) => total + checkout.slots.length, 0), 4);
});

test('a rush of 24 customers clears the single stand and checkout without crossing fixtures', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    while (simulation.customers.length < 24) simulation.spawnCustomer();
    for (const customer of simulation.customers) {
        Object.assign(customer, simulation.doorInside);
        simulation.setRoute(customer, []);
    }
    simulation.update(0.05);
    assert.deepEqual(simulation.appleLanes.map(lane => lane.queue.length), [24]);
    const obstacles = [...layout.walls, layout.shelf, ...layout.cashiers];
    for (let frame = 0; frame < 180 * 30; frame++) {
        simulation.update(1 / 30);
        for (const customer of simulation.customers) {
            const local = { x: customer.x - site.warehouse.x, y: customer.y - site.warehouse.y };
            assert.ok(!obstacles.some(rect => contains(local, rect, 2)));
        }
    }
    assert.equal(simulation.sales, 24);
    assert.ok(simulation.appleLanes.every(lane => lane.queue.length === 0));
    assert.ok(simulation.checkouts.every(checkout => checkout.queue.length === 0));
});

test('upgrades charge once per level, enforce limits, and improve the advertised jobs', () => {
    const simulation = createSimulation();
    assert.equal(simulation.buyUpgrade('servers'), false);
    assert.equal(simulation.buyUpgrade('unknown'), false);
    simulation.money = 1000;
    assert.equal(simulation.buyUpgrade('servers'), true);
    assert.equal(simulation.money, 960);
    assert.equal(simulation.serviceSeconds('servers'), 1.2 * 0.85);
    assert.equal(simulation.serviceSeconds('cashiers'), 1.4);
    simulation.buyUpgrade('cashiers');
    assert.equal(simulation.serviceSeconds('cashiers'), 1.4 * 0.85);
    simulation.buyUpgrade('workers');
    assert.equal(simulation.operations.servers.length, 2);
    assert.equal(simulation.appleLanes.length, 2);
    const afterHire = simulation.money;
    assert.equal(simulation.buyUpgrade('workers'), false);
    assert.equal(simulation.money, afterHire);
    simulation.buyUpgrade('servers');
    simulation.buyUpgrade('servers');
    const balance = simulation.money;
    assert.equal(simulation.buyUpgrade('servers'), false);
    assert.equal(simulation.money, balance);
    assert.equal(simulation.getUpgrades().find(upgrade => upgrade.id === 'servers').canBuy, false);
});

test('invalid deltas are ignored and individual simulation steps stay bounded', () => {
    const simulation = createSimulation();
    const first = simulation.customers[0];
    const original = { x: first.x, y: first.y };
    for (const delta of [0, -1, NaN, Infinity]) simulation.update(delta);
    assert.equal(first.x, original.x);
    assert.equal(first.y, original.y);
    simulation.update(60 * 60);
    assert.ok(Math.hypot(first.x - original.x, first.y - original.y) <= first.speed * 0.1 + 0.001);
    assert.equal(simulation.money, 0);
});
