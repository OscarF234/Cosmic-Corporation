import test from 'node:test';
import assert from 'node:assert/strict';
import { footwear } from '../src/game/data/footwear.js';
import { productAtLevel } from '../src/game/data/products.js';
import { shipDisplay, shipView, WING_LIFT_X, shipWingRoomOffset, TRANSFER_FLOOR } from '../src/game/data/spaceship.js';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { shipFixtureAt } from '../src/game/rendering/SpaceshipRenderer.js';
import { captureSave, restoreSave, validateSave } from '../src/game/simulation/saveGame.js';

const snackShip = () => { const ship = new ShipSimulation(); ship.money = 1e12; for (let i = 0; i < 4; i++) ship.buildStall(); ship.buyShip(); return ship; };

test('Sole Society contains all fifty footwear discoveries with the established price progression', () => {
    assert.equal(footwear.length, 50); assert.equal(new Set(footwear.map(p => p.id)).size, 50);
    assert.equal(footwear[0].name, 'Flip-Flops'); assert.equal(footwear[26].name, 'Rocket-Powered Roller Skates');
    assert.equal(footwear.at(-1).name, 'Celestial Striders');
    for (const item of footwear.slice(1)) assert.equal(productAtLevel(item.unlockLevel, footwear).price, productAtLevel(item.unlockLevel - 1, footwear).price * 2);
});

test('buying the footwear wing activates its reserved room without moving cargo or docking', () => {
    const ship = snackShip(), fruitY = ship.floorDeck(0).walkY, cargoY = ship.floorDeck(ship.stockFloor).walkY;
    const worker = ship.stalls[0].operations.stockers[0];
    Object.assign(ship.lift, { floor: 8, targetFloor: 8, y: cargoY, phase: 'idle' });
    assert.equal(ship.getBuildOffer().name, 'Sole Society');
    ship.money = 31999; assert.equal(ship.buildStall(), false);
    ship.money = 32000; assert.ok(ship.buildStall()); assert.equal(ship.money, 0);
    assert.equal(ship.floorDeck(5).walkY, fruitY); assert.equal(ship.floorDeck(5).shipId, 1);
    assert.equal(ship.shuttle.y, fruitY); assert.equal(ship.floorDeck(ship.stockFloor).walkY, cargoY);
    assert.equal(worker.floor, 8); assert.equal(worker.y, cargoY);
    assert.equal(ship.lift.floor, 8); assert.equal(ship.lift.y, cargoY);
    assert.equal(ship.getProduct(5).price, 160); assert.equal(ship.getDisplayLevels(5).product, 1);
    assert.ok(shipView(ship).x + shipView(ship).width > ship.floorDeck(5).x + ship.floorDeck(5).width);
    ship.selectShip(1);
    const r = shipDisplay(5);
    assert.equal(shipFixtureAt({ x: r.x + 10, y: r.y + 10 }, ship.checkouts, ship), 'footwear');
    assert.equal(shipFixtureAt({ x: WING_LIFT_X, y: fruitY - 50 }, ship.checkouts, ship), 'wingLift');
    assert.ok(ship.floorDeck(TRANSFER_FLOOR).walkY > fruitY && ship.floorDeck(TRANSFER_FLOOR).walkY < ship.floorDeck(ship.stockFloor).y);
});

test('footwear shoppers and stockers use only the Aurora lift and return to its dock or cargo', () => {
    const ship = snackShip(); ship.buildStall();
    for (const lift of ['main', 'wing']) for (const id of ['speed', 'capacity']) while (ship.buyLiftUpgrade(id, lift)) {}
    for (let i = 0; i < 6; i++) for (const id of ['speed', 'capacity']) while (ship.buyStockerUpgrade(i, id)) {}
    const customerRides = new Set(), stockerRides = new Set();
    let crossed = false, paidAndReturned = false;
    for (let frame = 0; frame < 1000 * 30; frame++) {
        const before = new Map(ship.agents.map(p => [p.id, { ...p }]));
        ship.update(1 / 30);
        assert.ok(ship.lift.passengers.every(p => p.liftId === 'main'));
        assert.ok(ship.wingLift.passengers.every(p => p.liftId === 'wing'));
        for (const p of ship.agents) {
            const previous = before.get(p.id);
            if (previous && previous.floor !== p.floor) assert.equal(previous.state, 'inLift');
            if (p.stallIndex !== 5) continue;
            if (p.state === 'inLift') {
                (p.role ? stockerRides : customerRides).add(p.liftId);
                assert.equal(p.y, p.liftId === 'wing' ? ship.wingLift.y : ship.lift.y);
            } else if (p.state !== 'boardingLift') assert.equal(p.y, ship.floorDeck(p.floor).walkY);
            if (!p.role && p.floor === TRANSFER_FLOOR && p.x > 400 && p.x < 1100 && p.state === 'connectingLift') crossed = true;
            if (!p.role && p.hasPaid && p.state === 'boardingShip') paidAndReturned = true;
        }
    }
    assert.deepEqual([...customerRides].sort(), ['wing']);
    assert.deepEqual([...stockerRides].sort(), ['wing']);
    assert.equal(crossed, false); assert.ok(paidAndReturned);
    for (const shop of ship.stalls) {
        const inv = shop.operations.inventory;
        assert.ok(inv.delivered > 0); assert.equal(inv.apples, 14 + inv.delivered - inv.taken);
    }
});

test('every shop supports exactly five independently upgraded stalls inside their reserved room', () => {
    const ship = snackShip(); ship.buildStall();
    for (let shop = 0; shop < 6; shop++) {
        for (let i = 0; i < 4; i++) { assert.ok(ship.expandShop(shop)); assert.ok(ship.buildDisplay(shop)); }
        assert.equal(ship.stalls[shop].displaysBuilt, 5); assert.equal(ship.stalls[shop].operations.inventory.capacity, 70);
        const money = ship.money;
        assert.equal(ship.expandShop(shop), false); assert.equal(ship.buildDisplay(shop), false); assert.equal(ship.money, money);
        ship.buyUpgrade('product', shop, 4);
        assert.equal(ship.getDisplayLevels(shop, 4).product, 2); assert.equal(ship.getDisplayLevels(shop, 0).product, 1);
        ship.selectShip(shop >= 5 ? 1 : 0);
        const r = shipDisplay(shop, 4, ship.liftWidth, ship.shopDeckCount, shipWingRoomOffset(ship));
        assert.equal(shipFixtureAt({ x: r.x + 10, y: r.y + 10 }, ship.checkouts, ship), `${ship.stalls[shop].id}:4`);
    }
    assert.ok(shipDisplay(5, 4).x > shipDisplay(5, 0).x);
    assert.equal(ship.floorDeck(5).shipId, 1);
    const restored = new ShipSimulation(); restoreSave(restored, captureSave(ship));
    assert.deepEqual(restored.checkouts.map(c => c.x), ship.checkouts.map(c => c.x));
    assert.deepEqual(restored.floorDeck(5), ship.floorDeck(5));
});

test('new wing, independent elevators and five-stall progress survive saves while older saves stay unchanged', () => {
    const ship = snackShip(), oldSave = captureSave(ship); ship.buildStall();
    ship.buyLiftUpgrade('capacity', 'wing'); ship.buyLiftUpgrade('speed', 'wing');
    ship.buyLiftUpgrade('capacity'); ship.buyStockerUpgrade(5, 'capacity'); ship.buildCashier(5);
    for (let i = 0; i < 4; i++) { ship.expandShop(5); ship.buildDisplay(5); }
    ship.buyUpgrade('product', 5, 4);
    const save = captureSave(ship), restored = new ShipSimulation(); restoreSave(restored, save);
    assert.deepEqual(captureSave(restored), save);
    assert.equal(restored.getLiftOffer('capacity', 'wing').current, 2);
    assert.equal(restored.stalls[5].displaysBuilt, 5); assert.equal(restored.getDisplayLevels(5, 4).product, 2);
    const old = new ShipSimulation(); restoreSave(old, oldSave);
    assert.deepEqual(captureSave(old), oldSave); assert.equal(old.wingOpen, true);
    assert.equal(old.getBuildOffer().name, 'Sole Society');
    const corrupt = structuredClone(save); corrupt.ship.shops[5].expansion = 999; corrupt.ship.shops[5].displays = 999;
    assert.equal(validateSave(corrupt).ship.shops[5].displays, 5);
});
