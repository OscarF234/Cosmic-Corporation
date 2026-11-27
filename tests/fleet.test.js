import test from 'node:test';
import assert from 'node:assert/strict';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { captureSave, restoreSave } from '../src/game/simulation/saveGame.js';
import { departmentShip, shipFloors, shipDeck, spaceship } from '../src/game/data/spaceship.js';
import { shipFixtureAt } from '../src/game/rendering/SpaceshipRenderer.js';

const provisionedShip = () => {
    const ship = new ShipSimulation(); ship.money = 1e9;
    while (ship.buildStall()) {}
    return ship;
};

test('Aurora is a separate paid unlock after five departments, with no free fashion shops', () => {
    const ship = new ShipSimulation(); ship.money = 1e9;
    assert.equal(ship.buyShip(), false); assert.equal(ship.selectShip(1), false);
    while (ship.buildStall()) {}
    assert.equal(ship.stalls.length, 5); assert.equal(ship.getBuildOffer().locked, true);
    ship.money = 19999; assert.equal(ship.buyShip(), false);
    ship.money = 20000; assert.equal(ship.buyShip(), true); assert.equal(ship.money, 0);
    assert.equal(ship.stalls.length, 5); assert.equal(ship.buyShip(), false);
    assert.equal(ship.selectShip(1), true); assert.equal(ship.selectedShip, 1);
    assert.equal(ship.selectShip(999), false); assert.equal(ship.selectedShip, 1);
    assert.equal(ship.getBuildOffer().name, 'Sole Society');
    assert.equal(ship.buildStall(), false);
    ship.money = 32000; assert.equal(ship.buildStall(), true);
    assert.equal(ship.stalls[5].displayLevels[0].product, 1);
});

test('the main five rooms form two columns around one central elevator', () => {
    const ship = provisionedShip();
    assert.deepEqual(shipFloors(ship).filter(d => d.shopIndex !== undefined).map(d => d.shopIndex).sort(), [0, 1, 2, 3, 4]);
    for (const [left, right] of [[0, 1], [2, 3]]) {
        assert.equal(shipDeck(left).walkY, shipDeck(right).walkY);
        assert.ok(shipDeck(left).x + shipDeck(left).width < spaceship.liftX);
        assert.ok(shipDeck(right).x > spaceship.liftX);
    }
    const before = shipFloors(ship);
    ship.buyShip(); while (ship.buildStall()) {}
    assert.deepEqual(shipFloors(ship), before, 'Fashion purchases cannot grow the first vessel');
    ship.selectShip(1);
    assert.deepEqual(shipFloors(ship).filter(d => d.shopIndex !== undefined).map(d => d.shopIndex), [5, 6]);
    const fruit = shipDeck(0).display;
    assert.equal(shipFixtureAt({ x: fruit.x + 10, y: fruit.y + 10 }, ship.checkouts, ship), 'footwear');
    ship.selectShip(0);
    assert.equal(shipFixtureAt({ x: fruit.x + 10, y: fruit.y + 10 }, ship.checkouts, ship), 'apple');
});

test('both vessels trade, restock and return customers locally while views switch', () => {
    const ship = provisionedShip(); ship.buyShip(); while (ship.buildStall()) {}
    for (const lift of ['main', 'wing']) for (const id of ['speed', 'capacity']) while (ship.buyLiftUpgrade(id, lift)) {}
    for (let i = 0; i < 7; i++) for (const id of ['speed', 'capacity']) while (ship.buyStockerUpgrade(i, id)) {}
    const served = new Set(), returned = new Set(), paid = new Set();
    const balance = ship.money; let revenue = 0;
    for (let frame = 0; frame < 450 * 30; frame++) {
        if (frame % 120 === 0) ship.selectShip(frame % 240 === 0 ? 0 : 1);
        ship.update(1 / 30);
        for (const person of ship.customers) {
            assert.equal(person.shipId, departmentShip(person.stallIndex));
            assert.equal(ship.customerDock(person).shipId, person.shipId);
            if (person.hasPaid) served.add(person.stallIndex);
            if (person.state === 'boardingShip') returned.add(person.shipId);
        }
        assert.ok(ship.lift.passengers.every(person => person.shipId === 0));
        assert.ok(ship.wingLift.passengers.every(person => person.shipId === 1));
        for (const sale of ship.drainSaleEvents()) {
            assert.ok(!paid.has(sale.customerId)); paid.add(sale.customerId); revenue += sale.amount;
        }
    }
    assert.equal(served.size, 7); assert.equal(returned.size, 2);
    assert.equal(ship.money - balance, revenue);
    for (const shop of ship.stalls) {
        const stock = shop.operations.inventory;
        assert.ok(stock.delivered > 0);
        assert.equal(stock.apples, 14 + stock.delivered - stock.taken);
    }
});

test('a purchased empty ship persists and existing fashion saves migrate without another fee', () => {
    const ship = provisionedShip(); ship.buyShip(); ship.selectShip(1);
    const emptySave = captureSave(ship), empty = new ShipSimulation(); restoreSave(empty, emptySave);
    assert.deepEqual(captureSave(empty), emptySave);
    assert.equal(empty.secondShipOwned, true); assert.equal(empty.stalls.length, 5);
    while (ship.buildStall()) {}
    ship.buyUpgrade('product', 6); ship.buyLiftUpgrade('capacity', 'wing');
    const oldSave = captureSave(ship); delete oldSave.ship.secondShip; delete oldSave.ship.selectedShip;
    const restored = new ShipSimulation(); restoreSave(restored, oldSave);
    assert.equal(restored.secondShipOwned, true); assert.equal(restored.selectedShip, 0);
    assert.equal(restored.money, oldSave.money);
    assert.deepEqual(captureSave(restored).stalls, oldSave.stalls);
    assert.equal(restored.getLiftOffer('capacity', 'wing').current, 2);
    assert.ok(restored.stalls.slice(5).every(s => s.operations.stockers[0].floor === 9));
    const firstOnly = provisionedShip(), firstRestored = new ShipSimulation();
    restoreSave(firstRestored, captureSave(firstOnly)); assert.equal(firstRestored.secondShipOwned, false);
});
