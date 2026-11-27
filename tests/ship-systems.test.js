import test from 'node:test';
import assert from 'node:assert/strict';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { spaceship, shipDeck, shipDisplay, shipView } from '../src/game/data/spaceship.js';
import { shipFixtureAt } from '../src/game/rendering/SpaceshipRenderer.js';
import { captureSave, restoreSave, validateSave, createSaveStore } from '../src/game/simulation/saveGame.js';

const run = (simulation, seconds) => { for (let i = 0; i < seconds * 30; i++) simulation.update(1 / 30); };
const richShip = () => { const ship = new ShipSimulation(); ship.money = 1e8; ship.buildStall(); return ship; };

test('cashiers and scanner upgrades belong to their own shop, on the left of its displays', () => {
    const ship = richShip();
    assert.ok(ship.buildCashier(1));
    assert.deepEqual(ship.stalls.map(s => s.operations.cashiers.length), [1, 2]);
    assert.ok(ship.buyUpgrade('cashiers', 1));
    assert.equal(ship.serviceSeconds('cashiers', undefined, 0), 1.4);
    assert.equal(ship.serviceSeconds('cashiers', undefined, 1), 1.19);
    for (const shop of [0, 1]) while (ship.buildCashier(shop)) {}
    assert.deepEqual(ship.stalls.map(s => s.operations.cashiers.length), [4, 4]);
    for (const counter of ship.checkouts) {
        assert.ok(counter.x + counter.width < shipDisplay(counter.stallIndex).x);
        assert.equal(shipFixtureAt({ x: counter.x + 12, y: counter.y }, ship.checkouts, ship), counter.stallIndex ? 'meat' : 'apple');
    }
    assert.ok(ship.employees.every(person => person.role !== 'server'));
    assert.equal(ship.buyUpgrade('workers'), false);
});

test('room permits unlock separately purchased stalls, stock space and live pickup lines', () => {
    const ship = richShip(), width = shipView(ship).width;
    assert.equal(ship.buildDisplay(0), false, 'Cannot buy a display without an unlocked bay');
    assert.ok(ship.expandShop(0));
    assert.equal(shipView(ship).width, width);
    assert.equal(ship.stalls[0].displaysBuilt, 1, 'Expansion adds space, not a free display');
    assert.ok(ship.buildDisplay(0));
    assert.equal(ship.stalls[0].operations.inventory.apples, 14, 'The new display must be restocked');
    assert.equal(ship.stalls[0].operations.inventory.capacity, 28);
    assert.equal(ship.pickupPositions[0].length, 2);
    assert.equal(ship.getDisplayOffer(1).locked, true, 'The other shop remains independent');
    for (let i = 0; i < 3; i++) { assert.ok(ship.expandShop(0)); assert.ok(ship.buildDisplay(0)); }
    const balance = ship.money;
    assert.equal(ship.expandShop(0), false); assert.equal(ship.buildDisplay(0), false);
    assert.equal(ship.money, balance);
    const fixture = shipDisplay(0, 2);
    assert.equal(shipFixtureAt({ x: fixture.x + 20, y: fixture.y }, ship.checkouts, ship), 'apple:2');
});

test('capacity widens the elevator right and carries multiple people without teleporting floors', () => {
    const ship = richShip(); ship.customers = [];
    for (let i = 0; i < 3; i++) assert.ok(ship.buyLiftUpgrade('capacity'));
    assert.equal(ship.liftCapacity, 4); assert.equal(ship.liftWidth, 102);
    assert.equal(shipFixtureAt({ x: spaceship.liftX, y: 400 }, ship.checkouts, ship), 'lift');
    for (let i = 0; i < 4; i++) {
        ship.spawnCustomer();
        const customer = ship.customers.at(-1);
        customer.x = ship.liftQueuePosition({ floor: 0 }, i); customer.floor = 0; customer.y = ship.floorDeck(0).walkY;
        ship.queueLift(customer, 'main', 1, 'shop');
    }
    ship.updateLift(1 / 30);
    assert.equal(ship.lift.passengers.length, 4);
    for (let frame = 0; frame < 600; frame++) {
        const before = new Map(ship.customers.map(p => [p.id, { ...p }]));
        ship.updateLift(1 / 30);
        for (const person of ship.customers) {
            if (person.state === 'inLift') assert.equal(person.y, ship.lift.y);
            if (before.get(person.id).floor !== person.floor) {
                assert.equal(before.get(person.id).state, 'inLift');
                assert.equal(person.floor, 1);
            }
        }
        if (ship.lift.phase === 'idle') break;
    }
    assert.ok(ship.customers.every(person => person.floor === 1));
    assert.equal(new Set(ship.customers.map(person => person.x)).size, 4, 'A seat position for each passenger');
    const oldSpeed = ship.liftSpeed; ship.buyLiftUpgrade('speed'); assert.ok(ship.liftSpeed > oldSpeed);
});

test('new stalls start at product level one, upgrade independently, and sell their own product', () => {
    const ship = richShip();
    for (let i = 0; i < 8; i++) ship.buyUpgrade('product', 0);
    ship.buyUpgrade('servers', 0);
    const firstLevel = ship.getDisplayLevels(0).product;
    ship.expandShop(0); ship.buildDisplay(0);
    assert.equal(ship.getDisplayLevels(0, 1).product, 1);
    assert.equal(ship.getDisplayLevels(0, 1).servers, 0);
    assert.equal(ship.getProduct(0, undefined, 1).name, 'Apple');
    const customer = ship.customers[0];
    Object.assign(customer, { floor: 0, y: ship.floorDeck(0).walkY, x: ship.pickupPositions[0][1], state: 'toProduct', lane: 1, displayIndex: 1 });
    for (let i = 0; i < 60; i++) ship.updateCustomer(customer, 1 / 30);
    assert.ok(customer.hasApple);
    assert.equal(customer.product.name, 'Apple'); assert.equal(customer.product.price, 5);
    ship.buyUpgrade('product', 0, 1); ship.buyUpgrade('servers', 0, 1);
    assert.equal(ship.getDisplayLevels(0, 1).product, 2);
    assert.equal(ship.getDisplayLevels(0).product, firstLevel);
    const beforeCheckout = ship.money;
    for (let i = 0; i < 600 && !customer.hasPaid; i++) ship.updateCustomer(customer, 1 / 30);
    assert.equal(ship.money - beforeCheckout, 5, 'The sale retains the product collected before an upgrade');
    const restored = new ShipSimulation(); restoreSave(restored, captureSave(ship));
    assert.deepEqual(restored.stalls[0].displayLevels, ship.stalls[0].displayLevels);
});

test('previous shared-level saves retain existing stall progress while later purchases start fresh', () => {
    const original = richShip(); original.expandShop(0); original.buildDisplay(0);
    const oldSave = captureSave(original);
    oldSave.stalls[0].levels.product = 20; oldSave.stalls[0].levels.servers = 2;
    oldSave.ship.shops.forEach(shop => { delete shop.displayLevels; });
    const restored = new ShipSimulation(); restoreSave(restored, oldSave);
    assert.equal(restored.getDisplayLevels(0, 0).product, 20);
    assert.equal(restored.getDisplayLevels(0, 1).product, 20);
    restored.expandShop(0); restored.buildDisplay(0);
    assert.equal(restored.getDisplayLevels(0, 2).product, 1);
    assert.equal(restored.getDisplayLevels(0, 2).servers, 0);
});

test('elevator capacity uses its permanent shaft without moving fixtures or growing the hull', () => {
    const ship = richShip();
    const customer = ship.customers[0], worker = ship.stalls[0].operations.stockers[0];
    customer.x = shipDisplay(0, 0, ship.liftWidth).x + 30; customer.floor = 0; customer.y = ship.floorDeck(0).walkY;
    const initialRoom = shipDeck(0, ship.liftWidth), initialView = shipView(ship).width;
    const initialCustomerX = customer.x, initialHome = worker.homeX, initialCheckout = ship.checkouts[0].x;
    const initialDisplay = shipDisplay(0, 0, ship.liftWidth).x;
    for (let level = 0; level <= 3; level++) {
        const room = shipDeck(0, ship.liftWidth), shaftLeft = spaceship.liftX - 44;
        assert.ok(room.x + room.width < shaftLeft, 'The central shaft remains between both shop columns');
        assert.equal(room.x, initialRoom.x);
        assert.equal(shipView(ship).width, initialView, 'The outer hull is unchanged by cabin capacity');
        assert.equal(shipDisplay(0, 0, ship.liftWidth).x, initialDisplay);
        assert.equal(ship.checkouts[0].x, initialCheckout);
        assert.equal(customer.x, initialCustomerX);
        assert.equal(worker.homeX, initialHome);
        if (level < 3) assert.ok(ship.buyLiftUpgrade('capacity'));
    }
    const checkout = ship.checkouts[0];
    assert.equal(shipFixtureAt({ x: checkout.x + 12, y: checkout.y }, ship.checkouts, ship), 'apple');
    const restored = new ShipSimulation(); restoreSave(restored, captureSave(ship));
    assert.equal(restored.checkouts[0].x, checkout.x);
    assert.equal(restored.stalls[0].operations.stockers[0].homeX, worker.homeX);
    assert.equal(shipDeck(2, restored.liftWidth).x, shipDeck(2, ship.liftWidth).x);
});

test('growing rooms leaves lift passengers, waiting customers and the dock anchored', () => {
    const ship = richShip();
    const passenger = ship.customers[0];
    passenger.state = 'inLift'; passenger.x = spaceship.liftX; ship.lift.passengers = [passenger];
    ship.spawnCustomer(); const waiting = ship.customers.at(-1);
    waiting.state = 'waitingLift'; waiting.x = spaceship.liftX - 24;
    const dockX = ship.shuttle.x;
    ship.buyLiftUpgrade('capacity');
    assert.equal(passenger.x, spaceship.liftX);
    assert.equal(waiting.x, spaceship.liftX - 24);
    assert.equal(ship.shuttle.x, dockX);
});

test('cargo crew load downstairs, use the shared lift both ways and restore depleted stock', () => {
    const ship = richShip();
    for (const id of ['speed', 'capacity']) while (ship.buyLiftUpgrade(id)) {}
    ship.stalls.forEach(s => { s.operations.inventory.apples = 0; s.operations.inventory.taken = 14; });
    assert.ok(ship.employees.filter(p => p.role === 'stocker').every(p => p.floor === ship.stockFloor && p.y === ship.floorDeck(ship.stockFloor).walkY));
    const rides = [new Set(), new Set()], delivered = [false, false], returned = [false, false];
    for (let frame = 0; frame < 180 * 30; frame++) {
        ship.update(1 / 30);
        ship.stalls.forEach((shop, i) => {
            const worker = shop.operations.stockers[0];
            if (worker.state === 'inLift') { rides[i].add(worker.liftPurpose); assert.equal(worker.y, ship.lift.y); }
            if (shop.operations.inventory.delivered > 0) delivered[i] = true;
            if (delivered[i] && worker.floor === ship.stockFloor && worker.state === 'idle') returned[i] = true;
            assert.equal(shop.operations.inventory.apples, 14 + shop.operations.inventory.delivered - shop.operations.inventory.taken);
        });
    }
    assert.deepEqual(delivered, [true, true]); assert.deepEqual(returned, [true, true]);
    rides.forEach(set => { assert.ok(set.has('deliver')); assert.ok(set.has('supply')); });
    assert.equal(shipFixtureAt({ x: 700, y: 1160 }, ship.checkouts, ship), 'stockroom');
});

test('all ship upgrades survive export, browser storage and restoration with independent shop progress', () => {
    const ship = richShip();
    ship.buyLiftUpgrade('speed'); ship.buyLiftUpgrade('capacity');
    ship.expandShop(0); ship.expandShop(0); ship.buildDisplay(0); ship.buildDisplay(0);
    ship.expandShop(1); ship.buildDisplay(1);
    ship.buildCashier(1); ship.buyUpgrade('cashiers', 1); ship.buyUpgrade('product', 0);
    ship.buyStockerUpgrade(0, 'speed'); ship.buyStockerUpgrade(1, 'capacity');
    ship.stalls[0].operations.inventory.apples = 35;
    ship.stalls[1].operations.inventory.apples = 25;
    const saved = captureSave(ship), raw = JSON.stringify(saved);
    const storage = { value: null, setItem(_key, value) { this.value = value; }, getItem() { return this.value; } };
    const store = createSaveStore(() => storage); assert.ok(store.write(JSON.parse(raw)));
    const restored = new ShipSimulation(); restoreSave(restored, store.load().data);
    assert.deepEqual(captureSave(restored), saved);
    assert.equal(restored.stalls[0].operations.inventory.capacity, 42);
    assert.equal(restored.stalls[1].operations.inventory.capacity, 28);
    run(restored, 60); assert.ok(restored.sales > saved.sales);
    const corrupted = JSON.parse(raw); corrupted.ship.lift.capacity = 999; corrupted.ship.shops[0].displays = 999;
    assert.equal(validateSave(corrupted).ship.lift.capacity, 3);
    assert.equal(validateSave(corrupted).ship.shops[0].displays, 3);
});

test('expanded shops, four-seat lift, eight cashiers and upgraded stockers keep serving peak traffic', () => {
    const ship = richShip();
    for (const id of ['speed', 'capacity']) while (ship.buyLiftUpgrade(id)) {}
    for (let shop = 0; shop < 2; shop++) {
        while (ship.expandShop(shop)) {}
        while (ship.buildDisplay(shop)) {}
        while (ship.buildCashier(shop)) {}
        for (const id of ['speed', 'capacity']) while (ship.buyStockerUpgrade(shop, id)) {}
    }
    while (ship.buyAdvertising()) {}
    let maxPassengers = 0; const stockerTrips = new Set();
    for (let frame = 0; frame < 600 * 30; frame++) {
        ship.update(1 / 30); maxPassengers = Math.max(maxPassengers, ship.lift.passengers.length);
        for (const person of ship.lift.passengers) if (person.role === 'stocker') stockerTrips.add(person.stallIndex);
        assert.ok(ship.lift.passengers.length <= ship.liftCapacity);
    }
    assert.ok(ship.sales > 200, `Expected steady traffic, saw ${ship.sales} sales`);
    assert.ok(maxPassengers > 1); assert.equal(stockerTrips.size, 2);
    assert.equal(new Set(ship.employees.map(p => p.id)).size, ship.employees.length);
    assert.ok(ship.stalls.every(s => s.operations.inventory.apples >= 0 && s.operations.inventory.apples <= 70));
});
