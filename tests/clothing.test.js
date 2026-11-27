import test from 'node:test';
import assert from 'node:assert/strict';
import { clothing } from '../src/game/data/clothing.js';
import { productAtLevel } from '../src/game/data/products.js';
import { shipDisplay, shipView, shipWingRoomOffset, TRANSFER_FLOOR } from '../src/game/data/spaceship.js';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { shipFixtureAt, SpaceshipRenderer } from '../src/game/rendering/SpaceshipRenderer.js';
import { drawShipHull } from '../src/game/rendering/shipHullArt.js';
import { captureSave, restoreSave } from '../src/game/simulation/saveGame.js';

const footwearShip = () => { const ship = new ShipSimulation(); ship.money = 1e12; for (let i = 0; i < 4; i++) ship.buildStall(); ship.buyShip(); ship.buildStall(); ship.selectShip(1); return ship; };

test('the fifty garments preserve the supplied order, names and normal discovery multipliers', () => {
    assert.equal(clothing.length, 50); assert.equal(new Set(clothing.map(p => p.id)).size, 50);
    assert.equal(clothing[0].name, 'Plain T-Shirt'); assert.equal(clothing[41].name, "Frost Queen's Gown");
    assert.equal(clothing[48].name, "Galactic Emperor's Regalia");
    assert.equal(clothing.at(-1).name, "Celestial Sovereign's Garments");
    for (const item of clothing.slice(1)) assert.equal(productAtLevel(item.unlockLevel, clothing).price, productAtLevel(item.unlockLevel - 1, clothing).price * 2);
});

test('the permanent hull encloses both wing rooms before and after their conversions', () => {
    const ship = footwearShip();
    for (let step = 0; step < 2; step++) {
        const dept = step ? 6 : 5, room = ship.floorDeck(dept);
        const end = room.x + room.width + ship.stalls[dept].expansion * 180;
        const rects = [], g = { fillStyle() { return this; }, fillRect(x,y,w,h) { rects.push({x,y,w,h}); return this; } };
        drawShipHull(g, ship);
        const right = Math.max(...rects.map(r => r.x + r.w));
        assert.ok(right > end + 100, 'The prow sits beyond the outer shop wall');
        assert.ok(shipView(ship).width >= right, 'The entire extended ship fits the framing bounds');
        assert.ok(rects.every(r => r.w >= 0 && r.h >= 0));
        if (!step) ship.buildStall();
    }
    assert.ok(ship.floorDeck(6).x > ship.floorDeck(5).x + ship.floorDeck(5).width);
    assert.equal(ship.floorDeck(6).walkY, ship.floorDeck(5).walkY);
});

test('clothing unlocks after footwear, starts at level one and keeps the permanent cargo stop untouched', () => {
    const ship = footwearShip(), worker = ship.stalls[0].operations.stockers[0], y = ship.floorDeck(ship.stockFloor).walkY;
    Object.assign(worker, { floor: 8, y, state: 'boardingLift', liftId: 'main', liftTarget: 0, liftPurpose: 'deliver' });
    Object.assign(ship.lift, { floor: 8, y, phase: 'boarding', targetFloor: 0, passengers: [worker] });
    const footX = ship.checkouts.find(c => c.stallIndex === 5).x;
    assert.equal(ship.getBuildOffer().name, 'Aesthetic Attires');
    ship.money = 127999; assert.equal(ship.buildStall(), false);
    ship.money = 128000; assert.ok(ship.buildStall()); assert.equal(ship.money, 0);
    assert.equal(ship.stockFloor, 8); assert.equal(worker.floor, 8); assert.equal(worker.y, y);
    assert.equal(ship.lift.floor, 8); assert.equal(ship.lift.y, y);
    assert.ok(ship.stalls.every((s, i) => s.operations.stockers[0].floor === ship.cargoFloor(i)));
    assert.equal(ship.checkouts.find(c => c.stallIndex === 5).x, footX);
    assert.equal(ship.getProduct(6).name, 'Plain T-Shirt'); assert.equal(ship.getProduct(6).price, 320);
    assert.equal(ship.getDisplayLevels(6).product, 1);
    const r = shipDisplay(6, 0, ship.liftWidth, ship.shopDeckCount, shipWingRoomOffset(ship));
    assert.equal(shipFixtureAt({ x: r.x + 20, y: r.y + 10 }, ship.checkouts, ship), 'clothing');
    assert.equal(shipFixtureAt({ x: ship.wingLiftX, y: 740 }, ship.checkouts, ship), 'wingLift');
});

test('both fashion shops use their own ship elevator for shopping, checkout and restocking', () => {
    const ship = footwearShip(); ship.buildStall();
    for (const lift of ['main', 'wing']) for (const id of ['speed', 'capacity']) while (ship.buyLiftUpgrade(id, lift)) {}
    for (let i = 0; i < 7; i++) for (const id of ['speed', 'capacity']) while (ship.buyStockerUpgrade(i, id)) {}
    const rides = [new Set(), new Set()], workers = [new Set(), new Set()], returns = new Set();
    let crossed = false;
    for (let frame = 0; frame < 1200 * 30; frame++) {
        ship.update(1 / 30);
        assert.ok(ship.lift.passengers.every(p => p.liftTarget !== 5 && p.liftTarget !== 6));
        for (const p of ship.agents) {
            if (p.stallIndex < 5) continue;
            if (p.state === 'inLift') {
                (p.role ? workers : rides)[p.stallIndex - 5].add(p.liftId);
                assert.equal(p.y, p.liftId === 'wing' ? ship.wingLift.y : ship.lift.y);
            } else if (p.state !== 'boardingLift') assert.equal(p.y, ship.floorDeck(p.floor).walkY);
            if (!p.role && p.hasPaid && p.state === 'boardingShip') returns.add(p.stallIndex);
            if (p.stallIndex === 6 && p.floor === TRANSFER_FLOOR && p.state === 'connectingLift') crossed = true;
        }
    }
    for (const set of [...rides, ...workers]) assert.deepEqual([...set].sort(), ['wing']);
    assert.equal(crossed, false); assert.equal(returns.size, 2);
    for (const shop of ship.stalls) {
        const inv = shop.operations.inventory;
        assert.ok(inv.delivered > 0); assert.equal(inv.apples, 14 + inv.delivered - inv.taken);
    }
});

test('seven-shop saves retain five-stall upgrades and every register position; older saves keep clothing locked', () => {
    const ship = footwearShip(), oldSave = captureSave(ship); ship.buildStall();
    for (const lift of ['main', 'wing']) while (ship.buyLiftUpgrade('capacity', lift)) {}
    for (let i = 0; i < 7; i++) {
        while (ship.expandShop(i)) {} while (ship.buildDisplay(i)) {} while (ship.buildCashier(i)) {}
    }
    ship.buyUpgrade('product', 6, 4); ship.buyUpgrade('servers', 6, 4); ship.buyStockerUpgrade(6, 'capacity');
    const save = captureSave(ship), restored = new ShipSimulation(); restoreSave(restored, save);
    assert.deepEqual(captureSave(restored), save);
    assert.deepEqual(restored.checkouts.map(c => [c.x,c.y,c.payment]), ship.checkouts.map(c => [c.x,c.y,c.payment]));
    assert.deepEqual(restored.floorDeck(6), ship.floorDeck(6)); assert.equal(restored.stockFloor, 8);
    assert.equal(restored.getDisplayLevels(6, 4).product, 2);
    const old = new ShipSimulation(); restoreSave(old, oldSave);
    assert.deepEqual(captureSave(old), oldSave); assert.equal(old.clothingOpen, false);
    assert.equal(old.getBuildOffer().name, 'Aesthetic Attires');
});

test('the complete renderer handles the starter ship and every purchased department', () => {
    const labels = [], rects = [];
    const graphics = () => ({ setDepth() { return this; }, setPosition() { return this; }, clear() { return this; },
        fillStyle() { return this; }, fillRect(x,y,w,h) { assert.ok(Number.isFinite(x + y + w + h)); assert.ok(w >= 0 && h >= 0); rects.push([x,y,w,h]); return this; }, destroy() {} });
    const scene = { add: { graphics, text(x,y,value) { labels.push(value); return { setDepth() { return this; }, destroy() {} }; } } };
    const ship = new ShipSimulation(); ship.money = 1e12;
    const renderer = new SpaceshipRenderer(scene);
    do { renderer.update(ship, 0); } while (ship.buildStall());
    assert.ok(!labels.includes('SOLE SOCIETY'));
    ship.buyShip(); while (ship.buildStall()) {} ship.selectShip(1); renderer.update(ship, 1);
    assert.ok(labels.includes('AESTHETIC ATTIRES') && labels.includes('SOLE SOCIETY'));
    for (let i = 0; i < 7; i++) { while (ship.expandShop(i)) {} while (ship.buildDisplay(i)) {} }
    renderer.update(ship, 60);
    assert.ok(rects.length > 1000);
});
