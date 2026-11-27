import test from 'node:test';
import assert from 'node:assert/strict';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { spaceship } from '../src/game/data/spaceship.js';
import { shipFixtureAt } from '../src/game/rendering/SpaceshipRenderer.js';
import { captureSave, restoreSave } from '../src/game/simulation/saveGame.js';

const run = (simulation, seconds) => { for (let i = 0; i < seconds * 30; i++) simulation.update(1 / 30); };

test('the spaceship starts with Fresh Picks, one register, and a docked visitor', () => {
    const simulation = new ShipSimulation();
    assert.deepEqual(simulation.stalls.map(stall => stall.type), ['fruit']);
    assert.equal(simulation.cashiersBuilt, 1);
    assert.equal(simulation.checkouts.length, 1);
    assert.equal(simulation.money, 0);
    assert.equal(simulation.customers.length, 1);
    assert.deepEqual(simulation.stalls.map((_, i) => simulation.getProduct(i).price), [5]);
    assert.equal(simulation.shuttle.phase, 'docked');
});

test('Primal Cuts must be purchased once, then ownership and progress survive saving', () => {
    const simulation = new ShipSimulation();
    assert.equal(simulation.getBuildOffer().cost, 100);
    assert.equal(simulation.getBuildOffer().canBuy, false);
    assert.equal(simulation.buildStall(), false);
    assert.equal(shipFixtureAt({ x: 1500, y: 750 }, simulation.checkouts, simulation), 'build');
    const starterSave = captureSave(simulation), starterRestored = new ShipSimulation();
    restoreSave(starterRestored, starterSave);
    assert.deepEqual(captureSave(starterRestored), starterSave);
    assert.equal(starterRestored.stalls.length, 1);
    run(simulation, 300);
    assert.ok(simulation.money >= 100, 'Fruit-only customers and the stocker must fund the first department');
    assert.ok(simulation.customers.every(person => person.stallIndex === 0));
    const balance = simulation.money;
    assert.ok(simulation.buildStall());
    assert.equal(simulation.money, balance - 100);
    assert.equal(simulation.stalls[1].displayLevels[0].product, 1);
    assert.equal(simulation.stalls[1].operations.cashiers.length, 1);
    assert.equal(simulation.stalls[1].operations.stockers.length, 1);
    assert.equal(simulation.buildStall(), false);
    const save = captureSave(simulation), restored = new ShipSimulation();
    restoreSave(restored, save);
    assert.deepEqual(captureSave(restored), save);
});

test('a complete visit boards, uses the lift, buys once, pays, and returns to a docked shuttle', () => {
    const simulation = new ShipSimulation(); simulation.money = 100; simulation.buildStall();
    const stages = new Map(), paidIds = new Set();
    let moneyFromEvents = 0, sawLiftMoving = false, completedFruit = false, completedMeat = false;
    for (let frame = 0; frame < 120 * 30; frame++) {
        const previous = new Map(simulation.customers.map(person => [person.id, { ...person }]));
        simulation.update(1 / 30);
        for (const event of simulation.drainSaleEvents()) {
            assert.ok(!paidIds.has(event.customerId), 'Only one payment per customer');
            paidIds.add(event.customerId); moneyFromEvents += event.amount;
        }
        for (const customer of simulation.customers) {
            const states = stages.get(customer.id) ?? new Set(); states.add(customer.state); stages.set(customer.id, states);
            if (customer.state === 'inLift') {
                sawLiftMoving = true;
                assert.equal(customer.x, spaceship.liftX);
                assert.equal(customer.y, simulation.lift.y);
            }
            if (!['inLift', 'boardingLift'].includes(customer.state)) assert.equal(customer.y, simulation.floorDeck(customer.floor).walkY);
            const before = previous.get(customer.id);
            if (before && before.floor !== customer.floor) {
                assert.ok(['inLift', 'boardingLift'].includes(before.state));
                assert.ok(Math.abs(customer.x - spaceship.liftX) <= 96 / 30 + 0.001, 'Only one walking step after the lift opens');
            }
            if (customer.state === 'boardingShip') assert.equal(simulation.shuttle.phase, 'docked');
            if (customer.hasPaid && customer.state === 'boardingShip') {
                if (customer.stallIndex === 0) {
                    completedFruit = true;
                } else { completedMeat = true; assert.ok(states.has('inLift')); }
            }
        }
    }
    assert.ok(completedFruit && completedMeat && sawLiftMoving);
    assert.ok(simulation.shuttle.visits > 8);
    assert.ok(simulation.sales > 15);
    assert.equal(simulation.money, moneyFromEvents);
    assert.ok(simulation.customers.length <= 12);
});

test('stock recovers from empty and each sale removes exactly one item', () => {
    const simulation = new ShipSimulation(); simulation.money = 100; simulation.buildStall();
    simulation.stalls.forEach(stall => { stall.operations.inventory.apples = 0; stall.operations.inventory.taken = 14; });
    run(simulation, 240);
    for (const stall of simulation.stalls) {
        const inventory = stall.operations.inventory;
        assert.equal(inventory.apples, 14 + inventory.delivered - inventory.taken);
        assert.ok(inventory.delivered > 14 && inventory.apples >= 0 && inventory.apples <= 14);
    }
    const pickups = simulation.stalls.reduce((sum, stall) => sum + stall.operations.inventory.taken - 14, 0);
    assert.equal(pickups, simulation.sales + simulation.customers.filter(customer => customer.hasApple && !customer.hasPaid).length);
});

test('legacy mall saves preserve money, levels, stock, workers, advertising and every paid cashier', () => {
    for (const count of [1, 2, 3, 4]) {
        const original = new BusinessSimulation(site, createWarehouseLayout());
        original.money = 100000;
        original.buildStall();
        while (original.cashiersBuilt < count) original.buildCashier();
        original.buyUpgrade('workers'); original.buyUpgrade('workers', 1);
        original.buyUpgrade('product'); original.buyUpgrade('servers', 1);
        original.buyUpgrade('cashiers'); original.buyAdvertising();
        original.stalls[0].operations.inventory.apples = 8;
        original.stalls[1].operations.inventory.apples = 5;
        const save = captureSave(original), ship = new ShipSimulation();
        restoreSave(ship, save);
        const migrated = captureSave(ship);
        assert.equal(migrated.money, save.money);
        assert.equal(migrated.advertisingLevel, save.advertisingLevel);
        assert.equal(migrated.checkoutLevel, save.checkoutLevel);
        assert.deepEqual(migrated.stalls.map(s => [s.levels.product, s.levels.servers, s.levels.workers, s.stock]),
            save.stalls.map(s => [s.levels.product, s.levels.servers, s.levels.workers, s.stock]));
        assert.equal(ship.stalls[1].upgradeLevels.cashiers, save.checkoutLevel, 'Old global scanner upgrade applies to both shops');
        assert.equal(ship.checkouts.length, count + 1);
        assert.deepEqual(ship.stalls.map(stall => stall.operations.servers.length), [0, 0]);
        assert.deepEqual(ship.pickupPositions.map(lines => lines.length), [2, 2]);
    }
    const fruitOnly = captureSave(new BusinessSimulation(site, createWarehouseLayout()));
    const ship = new ShipSimulation(); restoreSave(ship, fruitOnly);
    assert.equal(ship.money, fruitOnly.money);
    assert.deepEqual(captureSave(ship).stalls[0], fruitOnly.stalls[0]);
    assert.equal(ship.stalls.length, 1, 'Fruit-only saves retain their unpurchased meat shop');
});

test('upgrades, extra registers and maximum docking traffic remain functional', () => {
    const simulation = new ShipSimulation(); simulation.money = 100000; simulation.buildStall();
    while (simulation.buildCashier()) { /* All four paid fruit registers. */ }
    while (simulation.buyAdvertising()) { /* Use the established advertising prices and cap. */ }
    assert.equal(simulation.cashiersBuilt, 4);
    assert.equal(simulation.getCustomerRate(), 30);
    assert.equal(simulation.buyUpgrade('workers'), false);
    for (const id of ['speed', 'capacity']) while (simulation.buyLiftUpgrade(id)) {}
    for (let index = 0; index < 2; index++) for (const id of ['speed', 'capacity']) while (simulation.buyStockerUpgrade(index, id)) {}
    assert.ok(simulation.buyUpgrade('product', 1));
    const balance = simulation.money;
    assert.equal(simulation.buildCashier(), false);
    assert.equal(simulation.money, balance);
    run(simulation, 360);
    assert.ok(simulation.sales > 120, 'Shuttles and lift must keep serving during busy traffic');
    assert.ok(simulation.stalls.every(stall => stall.operations.inventory.taken > 35));
    assert.ok(simulation.customers.length <= 12);
    assert.equal(new Set(simulation.employees.map(person => person.id)).size, simulation.employees.length);
});

test('side-view display tops and every built checkout open the existing interfaces', () => {
    const simulation = new ShipSimulation(); simulation.money = 1000; simulation.buildStall();
    while (simulation.buildCashier()) { /* Hit-test every purchased fixture. */ }
    spaceship.decks.slice(0, 2).forEach((deck, i) => {
        assert.equal(shipFixtureAt({ x: deck.display.x + 20, y: deck.display.y - 6 }, simulation.checkouts), i ? 'meat' : 'apple');
    });
    for (const counter of simulation.checkouts) assert.equal(shipFixtureAt({ x: counter.x + 12, y: counter.y - 5 }, simulation.checkouts), counter.stallIndex ? 'meat' : 'apple');
    assert.equal(shipFixtureAt({ x: 50, y: 80 }, simulation.checkouts), null);
});
