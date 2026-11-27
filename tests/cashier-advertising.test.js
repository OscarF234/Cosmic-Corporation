import test from 'node:test';
import assert from 'node:assert/strict';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { fixtureAt } from '../src/game/ui/fixtureInteractions.js';
import { carsOverlap } from '../src/game/simulation/ParkingTraffic.js';

const createSimulation = () => new BusinessSimulation(site, createWarehouseLayout(site.warehouse.width, site.warehouse.height));

test('second cashier charges once, keeps the original queue, and adds a staffed vertical checkout', () => {
    const simulation = createSimulation();
    const first = simulation.checkouts[0];
    const point = { x: simulation.layout.secondCounter.x + 10, y: simulation.layout.secondCounter.y + 20 };
    assert.equal(fixtureAt(simulation.layout, point), null);
    assert.equal(simulation.buildSecondCashier(), false);
    simulation.money = 125;
    assert.equal(simulation.buildSecondCashier(), true);
    assert.equal(simulation.money, 50);
    assert.equal(simulation.buildSecondCashier(), false);
    assert.equal(simulation.money, 50);
    assert.equal(simulation.checkouts[0], first);
    assert.equal(simulation.checkouts.length, 2);
    assert.equal(simulation.operations.cashiers.length, 2);
    assert.equal(fixtureAt(simulation.layout, point), 'cashier');
    assert.ok(simulation.layout.secondCounter.height > simulation.layout.secondCounter.width);
    assert.notEqual(simulation.checkouts[0].payment.x, simulation.checkouts[1].payment.x);
    assert.equal(new Set(simulation.employees.map(person => person.id)).size, simulation.employees.length);
    simulation.buyUpgrade('cashiers');
    assert.equal(simulation.serviceSeconds('cashiers'), 1.4 * 0.85);
});

test('advertising raises actual arrivals, updates the timer, and caps safely at thirty per minute', () => {
    const base = createSimulation();
    const advertised = createSimulation();
    assert.equal(advertised.buyAdvertising(), false);
    advertised.money = 75;
    assert.equal(advertised.buyAdvertising(), true);
    assert.equal(advertised.money, 0);
    assert.equal(advertised.getCustomerRate(), 15);
    for (let frame = 0; frame < 60 * 30; frame++) {
        base.update(1 / 30);
        advertised.update(1 / 30);
    }
    assert.ok(advertised.traffic.nextId > base.traffic.nextId, 'Advertising must bring additional real cars');
    advertised.money = 10_000;
    while (advertised.advertisingLevel < 6) {
        const offer = advertised.getAdvertisingOffer();
        const balance = advertised.money;
        assert.equal(advertised.buyAdvertising(), true);
        assert.equal(advertised.money, balance - offer.cost);
        assert.ok(advertised.spawnTimer <= 60 / advertised.getCustomerRate());
    }
    assert.equal(advertised.getCustomerRate(), 30);
    const balance = advertised.money;
    assert.equal(advertised.buyAdvertising(), false);
    assert.equal(advertised.money, balance);
});

test('two fruit cashiers and the butcher cashier serve a rush without crossing counters', () => {
    const simulation = createSimulation();
    simulation.money = 2000;
    simulation.buildSecondStall();
    simulation.buildSecondCashier();
    simulation.buyUpgrade('workers');
    simulation.buyUpgrade('workers', 1);
    simulation.spawnTimer = Infinity;
    simulation.money = 0;
    while (simulation.customers.length < 24) simulation.spawnCustomer();
    for (const customer of simulation.customers) {
        Object.assign(customer, simulation.doorInside);
        simulation.setRoute(customer, []);
    }
    const used = new Set();
    const obstacles = [...simulation.layout.walls, ...simulation.layout.shelves, ...simulation.layout.cashiers];
    for (let frame = 0; frame < 240 * 30; frame++) {
        simulation.update(1 / 30);
        for (const customer of simulation.customers) {
            if (customer.state === 'checkingOut') used.add(customer.checkout);
            const x = customer.x - site.warehouse.x, y = customer.y - site.warehouse.y;
            assert.ok(!obstacles.some(rect => x > rect.x && x < rect.x + rect.width
                && y > rect.y && y < rect.y + rect.height), 'Shopper crossed a counter');
        }
    }
    assert.equal(used.size, 3);
    assert.equal(simulation.sales, 24);
    assert.equal(simulation.money, 180);
    assert.ok(simulation.checkouts.every(checkout => checkout.queue.length === 0));
});

test('maximum advertising keeps traffic and checkout moving for six minutes', () => {
    const simulation = createSimulation();
    simulation.money = 100_000;
    simulation.buildSecondStall();
    simulation.buildSecondCashier();
    simulation.buyUpgrade('workers');
    simulation.buyUpgrade('workers', 1);
    while (simulation.buyAdvertising()) { /* Buy each available campaign. */ }
    let previousTrips = 0;
    for (let frame = 0; frame < 360 * 30; frame++) {
        simulation.update(1 / 30);
        const cars = simulation.traffic.cars;
        assert.ok(cars.length <= 24);
        assert.equal(new Set(cars.map(car => car.spot.id)).size, cars.length);
        if (frame % 30 === 0) {
            for (const [index, car] of cars.entries()) {
                for (const other of cars.slice(index + 1)) assert.equal(carsOverlap(car, other), false);
            }
        }
        if (frame > 120 * 30 && frame % (60 * 30) === 0) {
            assert.ok(simulation.traffic.completedTrips > previousTrips, 'Busy traffic stopped moving');
            previousTrips = simulation.traffic.completedTrips;
        }
        for (const stall of simulation.stalls) {
            const stock = stall.operations.inventory;
            assert.equal(stock.apples, 14 + stock.delivered - stock.taken);
        }
    }
    assert.ok(simulation.sales > 60);
    assert.ok(simulation.traffic.completedTrips > 50);
});
