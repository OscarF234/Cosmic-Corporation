import test from 'node:test';
import assert from 'node:assert/strict';
import { snacks } from '../src/game/data/snacks.js';
import { productAtLevel } from '../src/game/data/products.js';
import { spaceship, shipFloors, shipStockroom, shipDisplay, shipView } from '../src/game/data/spaceship.js';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { shipFixtureAt } from '../src/game/rendering/SpaceshipRenderer.js';
import { captureSave, restoreSave, validateSave } from '../src/game/simulation/saveGame.js';

const beverageShip = () => { const ship = new ShipSimulation(); ship.money = 1e8; ship.buildStall(); ship.buildStall(); ship.buildStall(); return ship; };
const run = (ship, seconds) => { for (let i = 0; i < seconds * 30; i++) ship.update(1 / 30); };

test('Crunch Central has fifty snacks with the existing unlock and profit progression', () => {
    assert.equal(snacks.length, 50); assert.equal(new Set(snacks.map(p => p.id)).size, 50);
    assert.equal(snacks[0].name, 'Potato Chips'); assert.equal(snacks[24].name, 'Chocolate-Covered Pretzels');
    assert.equal(snacks.at(-1).name, 'Infinity Bites');
    for (let i = 0; i < snacks.length; i++) {
        const product = productAtLevel(snacks[i].unlockLevel, snacks);
        assert.equal(product.name, snacks[i].name);
        if (i) assert.equal(product.price, productAtLevel(product.unlockLevel - 1, snacks).price * 2);
    }
});

test('snacks unlock after drinks, activate a reserved room, and expose correct shop hit targets', () => {
    const ship = beverageShip(); assert.equal(ship.getBuildOffer().name, 'Crunch Central');
    ship.money = 7999; assert.equal(ship.buildStall(), false);
    ship.money = 8000; const height = shipView(ship).height; assert.ok(ship.buildStall());
    assert.equal(ship.money, 0); assert.equal(ship.buildStall(), false);
    assert.deepEqual(ship.stalls.map(s => s.type), ['fruit', 'meat', 'bakery', 'beverage', 'snack']);
    assert.deepEqual(shipFloors(ship).map(d => d.id), ['snack', 'bakery', 'beverage', 'fruit', 'meat', 'stockroom']);
    assert.equal(shipView(ship).height, height);
    assert.equal(shipStockroom(ship).width, 928, 'Cargo already reserves all seven supply racks');
    assert.equal(shipStockroom(ship).walkY, 1190); assert.equal(ship.shuttle.y, ship.floorDeck(0).walkY);
    assert.equal(ship.getProduct(4).price, 80); assert.equal(ship.getDisplayLevels(4).product, 1);
    for (let shop = 0; shop < 5; shop++) {
        const r = shipDisplay(shop, 0, ship.liftWidth, ship.shopDeckCount);
        assert.equal(shipFixtureAt({ x: r.x + 30, y: r.y + 10 }, ship.checkouts, ship), ship.stalls[shop].id);
        const counter = ship.checkouts.find(c => c.stallIndex === shop);
        assert.equal(shipFixtureAt({ x: counter.x + 12, y: counter.y }, ship.checkouts, ship), ship.stalls[shop].id);
    }
    assert.equal(shipFixtureAt({ x: 500, y: 1160 }, ship.checkouts, ship), 'stockroom');
    assert.equal(shipFixtureAt({ x: spaceship.liftX, y: 1170 }, ship.checkouts, ship), 'lift');
});

test('room conversion preserves ongoing lift journeys and the permanent cargo stop', () => {
    const ship = beverageShip(), worker = ship.stalls[0].operations.stockers[0];
    Object.assign(worker, { state: 'inLift', floor: 1, y: 900, liftTarget: 8, liftPurpose: 'supply' });
    Object.assign(ship.lift, { floor: 1, targetFloor: 8, y: 900, phase: 'moving', passengers: [worker] });
    ship.buildStall();
    assert.equal(worker.floor, 1); assert.equal(worker.liftTarget, 8);
    assert.equal(worker.y, 900); assert.equal(ship.lift.y, 900); assert.equal(ship.lift.targetFloor, 8);
    let returnedToCargo = false;
    for (let frame = 0; frame < 900; frame++) { ship.update(1 / 30); if (worker.floor === 8) returnedToCargo = true; }
    assert.ok(returnedToCargo, 'The existing trip still reaches its saved cargo destination');
});

test('all five shops keep selling, returning visitors and restocking through the shared lift', () => {
    const ship = beverageShip(); ship.buildStall();
    for (const id of ['speed', 'capacity']) while (ship.buyLiftUpgrade(id)) {}
    for (let shop = 0; shop < 5; shop++) for (const id of ['speed', 'capacity']) while (ship.buyStockerUpgrade(shop, id)) {}
    const paid = new Set(), returned = new Set();
    for (let frame = 0; frame < 720 * 30; frame++) {
        ship.update(1 / 30);
        for (const person of ship.customers) {
            if (person.hasPaid) paid.add(person.stallIndex);
            if (person.hasPaid && person.state === 'boardingShip') returned.add(person.stallIndex);
            if (person.hasApple && person.stallIndex === 4) assert.equal(person.product.category, 'snack');
            if (!['inLift', 'boardingLift'].includes(person.state)) assert.equal(person.y, ship.floorDeck(person.floor).walkY);
        }
    }
    assert.equal(paid.size, 5); assert.equal(returned.size, 5);
    for (const shop of ship.stalls) {
        const inventory = shop.operations.inventory;
        assert.ok(inventory.delivered > 0);
        assert.equal(inventory.apples, 14 + inventory.delivered - inventory.taken);
    }
});

test('five-shop saves retain snack progress and older saves keep Crunch Central locked', () => {
    const ship = beverageShip(), oldSave = captureSave(ship); ship.buildStall();
    ship.buyUpgrade('product', 4); ship.buyUpgrade('servers', 4); ship.buyUpgrade('cashiers', 4);
    ship.expandShop(4); ship.buildDisplay(4); ship.buyUpgrade('product', 4, 1); ship.buildCashier(4);
    ship.buyStockerUpgrade(4, 'capacity'); ship.buyLiftUpgrade('capacity');
    const saved = captureSave(ship), restored = new ShipSimulation(); restoreSave(restored, saved);
    assert.deepEqual(captureSave(restored), saved); assert.equal(restored.stockFloor, 8);
    assert.equal(restored.getDisplayLevels(4, 1).product, 2);
    const oldRestored = new ShipSimulation(); restoreSave(oldRestored, oldSave);
    assert.equal(oldRestored.stalls.length, 4); assert.equal(oldRestored.stockFloor, 8);
    assert.equal(oldRestored.getBuildOffer().name, 'Crunch Central');
    assert.throws(() => validateSave({ ...saved, stalls: [saved.stalls[0], saved.stalls[1], saved.stalls[2], saved.stalls[4]] }));
});
