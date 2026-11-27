import test from 'node:test';
import assert from 'node:assert/strict';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { captureSave, restoreSave, validateSave } from '../src/game/simulation/saveGame.js';
import { shipCockpit, shipStockroom, shipHullSections, shipView, shipBoosters } from '../src/game/data/spaceship.js';
import { drawShipHull } from '../src/game/rendering/shipHullArt.js';
import { shipFixtureAt } from '../src/game/rendering/SpaceshipRenderer.js';

const firstColumn = () => {
    const ship = new ShipSimulation(); ship.money = 1e9;
    while (ship.stalls.length < 5) ship.buildStall();
    return ship;
};

test('six total rear ports unlock with the completed first column and have distinct airlocks', () => {
    const ship = new ShipSimulation(); ship.money = 1e9;
    for (let count = 1; count < 5; count++) {
        assert.equal(ship.getDockOffer().locked, true); assert.equal(ship.buyDock(), false);
        ship.buildStall();
    }
    assert.equal(ship.getDockOffer().locked, false);
    const balance = ship.money;
    assert.ok(ship.buyDock()); assert.equal(ship.money, balance - 5000);
    assert.ok(ship.buyDock()); assert.equal(ship.money, balance - 20000);
    while (ship.buyDock()) {}
    assert.equal(ship.money, balance - 335000);
    assert.equal(ship.buyDock(), false); assert.equal(ship.customerCapacity, 42);
    assert.equal(ship.getAdvertisingOffer().perMinute, ship.getCustomerRate() + 30);
    assert.equal(new Set(ship.docks.map(d => d.shuttle.y)).size, 6);
    for (const dock of ship.docks) {
        assert.equal(dock.shuttle.y, ship.floorDeck(dock.floor).walkY);
        assert.equal(shipFixtureAt({ x: 180, y: dock.shuttle.y }, ship.checkouts, ship), 'docks');
    }
});

test('every additional shuttle sends shoppers who buy once and return to their own dock', () => {
    const ship = firstColumn(); while (ship.buyDock()) {}
    for (const id of ['speed', 'capacity']) while (ship.buyLiftUpgrade(id)) {}
    for (let i = 0; i < 5; i++) for (const id of ['speed', 'capacity']) while (ship.buyStockerUpgrade(i, id)) {}
    const entered = new Set(), paid = new Set(), returned = new Set(), paidIds = new Set();
    for (let frame = 0; frame < 900 * 30; frame++) {
        ship.update(1 / 30);
        for (const person of ship.customers) {
            if (person.state === 'arriving') { entered.add(person.dockId); assert.equal(person.floor, ship.customerDock(person).floor); }
            if (person.hasPaid) paid.add(person.dockId);
            if (person.state === 'boardingShip') {
                returned.add(person.dockId);
                assert.equal(person.floor, ship.customerDock(person).floor);
                assert.equal(ship.customerDock(person).shuttle.phase, 'docked');
            }
        }
        for (const sale of ship.drainSaleEvents()) { assert.ok(!paidIds.has(sale.customerId)); paidIds.add(sale.customerId); }
        assert.ok(ship.customers.length <= 42);
    }
    for (const set of [entered, paid, returned]) assert.deepEqual([...set].sort(), [0, 1, 2, 3, 4, 5]);
    assert.ok(ship.docks.every(dock => dock.shuttle.visits > 10));
    for (const shop of ship.stalls) {
        const inv = shop.operations.inventory;
        assert.equal(inv.apples, 14 + inv.delivered - inv.taken);
    }
});

test('dock purchases survive saving and old saves still start with their original single dock', () => {
    const ship = firstColumn(), oldSave = captureSave(ship);
    ship.buyDock(); ship.buyDock();
    const threePortSave = captureSave(ship), threePortShip = new ShipSimulation(); restoreSave(threePortShip, threePortSave);
    assert.equal(threePortShip.docks.length, 3); assert.equal(threePortShip.getDockOffer().cost, 45000);
    while (ship.buyDock()) {} ship.buyShip(); ship.buildStall(); ship.buildStall();
    const save = captureSave(ship), restored = new ShipSimulation(); restoreSave(restored, save);
    assert.deepEqual(captureSave(restored), save);
    assert.equal(restored.docks.length, 6); assert.equal(restored.docks.at(-1).floor, restored.stockFloor);
    assert.deepEqual(restored.docks.map(d => [d.floor, d.shuttle.y]), ship.docks.map(d => [d.floor, d.shuttle.y]));
    const old = new ShipSimulation(); restoreSave(old, oldSave);
    assert.equal(old.docks.length, 1); assert.deepEqual(captureSave(old), oldSave);
    const corrupt = structuredClone(save); corrupt.ship.docks = 999;
    assert.equal(validateSave(corrupt).ship.docks, 5);
});

test('each vessel has a cockpit below its right-hand rooms and armour around the central lift', () => {
    const ship = firstColumn(); ship.buyShip(); ship.buildStall(); ship.buildStall(); ship.selectShip(1);
    const cargo = shipStockroom(ship), cockpit = shipCockpit(ship), wing = ship.floorDeck(5);
    assert.ok(cockpit.y > wing.walkY + 24);
    assert.equal(cockpit.x, ship.floorDeck(6).x); assert.equal(cockpit.width, wing.width);
    assert.equal(cockpit.y, cargo.y); assert.equal(cockpit.walkY, cargo.walkY);
    assert.ok(cockpit.walkY + 25 < shipView(ship).y + shipView(ship).height);
    assert.equal(shipFixtureAt({ x: cockpit.x + 30, y: cockpit.y + 30 }, ship.checkouts, ship), 'ship');
    const unused = { x: 2200, y: 1400 };
    assert.ok(!shipHullSections(ship).some(r => unused.x >= r.x && unused.x < r.right && unused.y >= r.y && unused.y < r.bottom));
    const rects = [], graphics = { fillStyle() { return this; }, fillRect(x, y, w, h) { rects.push({ x, y, w, h }); return this; } };
    drawShipHull(graphics, ship);
    const betweenColumns = { x: ship.wingLiftX, y: wing.y + 40 };
    assert.ok(rects.some(r => betweenColumns.x >= r.x && betweenColumns.x < r.x + r.w && betweenColumns.y >= r.y && betweenColumns.y < r.y + r.h));
    assert.ok(!rects.some(r => unused.x >= r.x && unused.x < r.x + r.w && unused.y >= r.y && unused.y < r.y + r.h));
    assert.ok(rects.every(r => r.w >= 0 && r.h >= 0));
});

test('edge boosters clear all six ports and move with the current ship size', () => {
    const ship = firstColumn(); while (ship.buyDock()) {}
    for (let phase = 0; phase < 3; phase++) {
        const [upper, lower] = shipBoosters(ship), ports = ship.docks.map(dock => dock.shuttle.y);
        assert.ok(upper + 106 < Math.min(...ports) - 72, 'Upper pod clears the highest berthing rail');
        assert.ok(lower >= Math.max(...ports) + 60, 'Lower pod clears the lowest berthing rail');
        assert.ok(lower + 106 < shipView(ship).y + shipView(ship).height);
        assert.equal(ship.docks.at(-1).floor, ship.stockFloor);
        assert.equal(ship.docks.at(-1).shuttle.y, shipStockroom(ship).walkY);
        if (phase < 2) ship.buildStall();
    }
});

test('fashion conversions keep active main-ship cargo-port trips at their destination', () => {
    const ship = firstColumn(); while (ship.buyDock()) {} ship.buyShip();
    const dock = ship.docks.at(-1); dock.shuttle.phase = 'docked'; ship.spawnCustomer(dock);
    const person = ship.customers.at(-1);
    Object.assign(person, { floor: 1, y: ship.floorDeck(1).walkY, x: ship.landingX(1), hasPaid: true });
    ship.requestLift(person, ship.stockFloor, 'leave');
    assert.equal(person.liftTarget, 8); assert.equal(person.liftId, 'main');
    ship.buildStall(); ship.buildStall();
    assert.equal(person.liftTarget, 8); assert.equal(ship.customerDock(person).floor, 8);
    assert.equal(person.shipId, 0);
});
