import test from 'node:test';
import assert from 'node:assert/strict';
import { bakery } from '../src/game/data/bakery.js';
import { productAtLevel } from '../src/game/data/products.js';
import { shipFloors, shipStockroom, shipDisplay, shipView } from '../src/game/data/spaceship.js';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { shipFixtureAt } from '../src/game/rendering/SpaceshipRenderer.js';
import { captureSave, restoreSave, validateSave } from '../src/game/simulation/saveGame.js';

const run = (ship, seconds) => { for (let i = 0; i < seconds * 30; i++) ship.update(1 / 30); };
const meatShip = () => { const ship = new ShipSimulation(); ship.money = 100000; ship.buildStall(); return ship; };

test('Golden Crust has all fifty ordered discoveries and uses the established profit progression', () => {
    assert.equal(bakery.length, 50); assert.equal(new Set(bakery.map(p => p.id)).size, 50);
    assert.equal(bakery[0].name, 'White Bread'); assert.equal(bakery[19].name, '\u00c9clair');
    assert.equal(bakery[28].name, 'Souffl\u00e9'); assert.equal(bakery.at(-1).name, 'Eclipse Gateau');
    for (let i = 0; i < bakery.length; i++) {
        const product = productAtLevel(bakery[i].unlockLevel, bakery);
        assert.equal(product.name, bakery[i].name);
        if (i) assert.equal(product.price, productAtLevel(product.unlockLevel - 1, bakery).price * 2);
    }
});

test('bakery unlocks after meat, costs 500, converts its reserved room and starts with a level-one stall', () => {
    const ship = new ShipSimulation(); ship.money = 600;
    assert.equal(ship.getBuildOffer().type, 'meat'); assert.equal(shipFloors(ship).length, 6);
    ship.buildStall(); assert.equal(ship.getBuildOffer().name, 'Golden Crust');
    assert.equal(ship.getBuildOffer().cost, 500);
    ship.money = 499; const before = ship.money; assert.equal(ship.buildStall(), false); assert.equal(ship.money, before);
    ship.money = 500; const height = shipView(ship).height;
    assert.ok(ship.buildStall()); assert.equal(ship.money, 0);
    assert.deepEqual(ship.stalls.map(s => s.type), ['fruit', 'meat', 'bakery']);
    assert.equal(shipFloors(ship).length, 6); assert.equal(shipView(ship).height, height);
    assert.deepEqual(shipFloors(ship).map(d => d.id), ['snack', 'bakery', 'beverage', 'fruit', 'meat', 'stockroom']);
    assert.ok(ship.floorDeck(0).walkY === ship.floorDeck(1).walkY && ship.floorDeck(1).walkY > ship.floorDeck(2).walkY);
    assert.equal(ship.shuttle.y, ship.floorDeck(0).walkY);
    assert.equal(shipStockroom(ship).walkY, 1190); assert.equal(ship.getProduct(2).price, 20);
    assert.equal(ship.getProduct(2).name, 'White Bread'); assert.equal(ship.getDisplayLevels(2).product, 1);
    assert.ok(ship.stalls.every(shop => shop.operations.stockers[0].floor === 8));
    const r = shipDisplay(2, 0, ship.liftWidth);
    assert.equal(shipFixtureAt({ x: r.x + 30, y: r.y + 10 }, ship.checkouts, ship), 'bakery');
    assert.equal(shipFixtureAt({ x: 500, y: 1160 }, ship.checkouts, ship), 'stockroom');
    assert.equal(ship.buildStall(), false);
});

test('bakery conversion leaves a boarding cargo lift and active cargo journeys untouched', () => {
    const ship = meatShip(), worker = ship.stalls[0].operations.stockers[0], y = ship.floorDeck(ship.stockFloor).walkY;
    Object.assign(worker, { state: 'boardingLift', floor: 8, y, liftTarget: 0, liftPurpose: 'deliver' });
    Object.assign(ship.lift, { floor: 8, targetFloor: 0, y, phase: 'boarding', passengers: [worker] });
    ship.buildStall();
    assert.equal(worker.floor, 8); assert.equal(worker.y, y); assert.equal(worker.liftTarget, 0);
    assert.equal(ship.lift.floor, 8); assert.equal(ship.lift.y, y);
    run(ship, 180); assert.ok(ship.sales > 0);
    const moving = meatShip(), crew = moving.stalls[0].operations.stockers[0];
    Object.assign(crew, { state: 'inLift', floor: 0, y: 1100, liftTarget: 8, liftPurpose: 'supply' });
    Object.assign(moving.lift, { floor: 0, targetFloor: 8, y: 1100, phase: 'moving', passengers: [crew] });
    moving.buildStall();
    assert.equal(moving.lift.targetFloor, 8); assert.equal(crew.liftTarget, 8);
    assert.equal(moving.lift.y, 1100);
    let reachedCargo = false;
    for (let frame = 0; frame < 900; frame++) { moving.update(1 / 30); if (crew.floor === 8) reachedCargo = true; }
    assert.ok(reachedCargo, 'The existing return trip still reaches cargo');
});

test('bakery customers buy, pay and return through the elevator while all three cargo crews restock', () => {
    const ship = meatShip(); ship.buildStall();
    for (const id of ['speed', 'capacity']) while (ship.buyLiftUpgrade(id)) {}
    for (let shop = 0; shop < 3; shop++) for (const id of ['speed', 'capacity']) while (ship.buyStockerUpgrade(shop, id)) {}
    let collectedBakery = false, returnedBakery = false;
    for (let frame = 0; frame < 420 * 30; frame++) {
        ship.update(1 / 30);
        for (const customer of ship.customers) {
            if (customer.stallIndex !== 2) continue;
            if (customer.hasApple) { collectedBakery = true; assert.equal(customer.product.category, 'bakery'); }
            if (customer.hasPaid && customer.state === 'boardingShip') returnedBakery = true;
        }
    }
    assert.ok(collectedBakery && returnedBakery);
    for (const shop of ship.stalls) {
        const inventory = shop.operations.inventory;
        assert.ok(inventory.delivered > 0);
        assert.equal(inventory.apples, 14 + inventory.delivered - inventory.taken);
    }
});

test('three-department saves round-trip all bakery upgrades without unlocking it in older saves', () => {
    const ship = meatShip(); const oldSave = captureSave(ship); ship.buildStall();
    ship.buyUpgrade('product', 2); ship.buyUpgrade('servers', 2); ship.buyUpgrade('cashiers', 2);
    ship.expandShop(2); ship.buildDisplay(2); ship.buyUpgrade('product', 2, 1); ship.buildCashier(2);
    ship.buyStockerUpgrade(2, 'capacity'); ship.buyLiftUpgrade('capacity');
    const saved = captureSave(ship), restored = new ShipSimulation(); restoreSave(restored, saved);
    assert.deepEqual(captureSave(restored), saved); assert.equal(restored.stockFloor, 8);
    assert.equal(restored.getDisplayLevels(2, 1).product, 2);
    const oldRestored = new ShipSimulation(); restoreSave(oldRestored, oldSave);
    assert.equal(oldRestored.stalls.length, 2); assert.equal(oldRestored.stockFloor, 8);
    assert.equal(oldRestored.getBuildOffer().name, 'Golden Crust');
    assert.throws(() => validateSave({ ...saved, stalls: [saved.stalls[0], saved.stalls[2]] }));
});
