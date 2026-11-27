import test from 'node:test';
import assert from 'node:assert/strict';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { captureSave, restoreSave } from '../src/game/simulation/saveGame.js';
import { shipFloors, shipHullSections, shipView, shipDisplay, shipCockpit, shipBoosters, MAX_SHOP_STALLS } from '../src/game/data/spaceship.js';
import { shipFixtureAt } from '../src/game/rendering/SpaceshipRenderer.js';
import { drawDepartmentEquipment, drawLockedRoom } from '../src/game/rendering/shipRoomArt.js';
import { initialShipCamera, shipCameraLimits } from '../src/game/ui/shipCamera.js';

const structure = ship => ({ rooms: shipFloors(ship), hull: shipHullSections(ship), view: shipView(ship), cockpit: shipCockpit(ship), boosters: shipBoosters(ship) });

test('the five main-ship rooms, docking heights and the hull remain fixed through every purchase', () => {
    const ship = new ShipSimulation(); ship.money = 1e12;
    const before = structure(ship), firstCustomer = { ...ship.customers[0] };
    assert.equal(before.rooms.filter(room => room.shopIndex !== undefined).length, 5);
    do {
        const fixtures = ship.checkouts.map(c => [c.x, c.y, c.payment.x]);
        for (const lift of ['main', 'wing']) for (const id of ['speed', 'capacity']) while (ship.buyLiftUpgrade(id, lift)) {}
        for (let shop = 0; shop < ship.stalls.length; shop++) {
            while (ship.expandShop(shop)) {} while (ship.buildDisplay(shop)) {}
            const room = ship.floorDeck(shop);
            for (let i = 0; i < MAX_SHOP_STALLS; i++) {
                const display = shipDisplay(shop, i);
                assert.ok(display.x >= room.x && display.x + display.width < room.x + room.width);
                assert.ok(display.y >= room.y && display.y + display.height <= room.walkY);
            }
        }
        assert.deepEqual(ship.checkouts.map(c => [c.x, c.y, c.payment.x]), fixtures);
        assert.deepEqual(structure(ship), before, 'Conversions and fit-out permits cannot stretch the silhouette');
        assert.equal(ship.shuttle.y, firstCustomer.y);
        assert.deepEqual(ship.customers[0], firstCustomer, 'Purchases do not teleport active people');
    } while (ship.buildStall());
});

test('closed departments and sealed stall bays open their correct construction screens', () => {
    const ship = new ShipSimulation(); ship.money = 1e9;
    for (let index = 0; index < 5; index++) {
        const r = shipDisplay(index);
        assert.equal(shipFixtureAt({ x: r.x + 10, y: r.y + 10 }, ship.checkouts, ship), index ? 'build' : 'apple');
    }
    const sealed = shipDisplay(0, 1), point = { x: sealed.x + 12, y: sealed.y + 12 };
    assert.equal(shipFixtureAt(point, ship.checkouts, ship), 'ship');
    ship.expandShop(0);
    assert.equal(shipFixtureAt(point, ship.checkouts, ship), 'apple');
    ship.buildDisplay(0);
    assert.equal(shipFixtureAt(point, ship.checkouts, ship), 'apple:1');
    ship.buildStall();
    const meat = shipDisplay(1);
    assert.equal(shipFixtureAt({ x: meat.x + 10, y: meat.y + 10 }, ship.checkouts, ship), 'meat');
});

test('department equipment and construction states fit within the assigned room interiors', () => {
    const ship = new ShipSimulation(), silhouettes = new Set();
    for (const deck of shipFloors(ship).filter(room => room.shopIndex !== undefined)) {
        const rects = [], g = { fillStyle() { return this; }, fillRect(x, y, w, h) { rects.push([x, y, w, h]); return this; } };
        drawDepartmentEquipment(g, deck);
        assert.ok(rects.length > 20);
        for (const [x, y, w, h] of rects) {
            assert.ok([x, y, w, h].every(Number.isInteger)); assert.ok(w > 0 && h > 0);
            assert.ok(x >= deck.x && x + w <= deck.x + deck.width);
            assert.ok(y >= deck.y && y + h <= deck.walkY + 4);
        }
        silhouettes.add(JSON.stringify(rects.map(([x, y, w, h]) => [x - deck.x, y - deck.y, w, h])));
        rects.length = 0; drawLockedRoom(g, deck, deck.shopIndex);
        assert.ok(rects.every(([x, y, w, h]) => x >= deck.x && x + w <= deck.x + deck.width && y >= deck.y && y + h <= deck.walkY));
    }
    assert.equal(silhouettes.size, 5, 'Each department has its own equipment silhouette');
});

test('existing progression restores inside the planned hull without unlocking reserved departments', () => {
    const ship = new ShipSimulation(); ship.money = 1e9; ship.buildStall();
    for (let i = 0; i < 4; i++) { ship.expandShop(1); ship.buildDisplay(1); }
    ship.buyUpgrade('product', 1, 4); ship.buyStockerUpgrade(1, 'speed');
    const save = captureSave(ship), restored = new ShipSimulation(); restoreSave(restored, save);
    assert.deepEqual(captureSave(restored), save);
    assert.equal(restored.stalls.length, 2); assert.equal(shipFloors(restored).length, 6);
    assert.deepEqual(structure(restored), structure(new ShipSimulation()));
});

test('the initial camera shows readable shops rather than automatically fitting the entire hull', () => {
    const ship = new ShipSimulation();
    for (const [width, height] of [[390, 844], [1440, 900], [2560, 1080]]) for (const density of [1, 2]) {
        const initial = initialShipCamera(width * density, height * density, 1 / density);
        const limits = shipCameraLimits(shipView(ship), width * density, height * density, 1 / density);
        assert.ok(initial.zoom / density >= 1, 'A world pixel remains at least one CSS pixel at startup');
        assert.ok(initial.zoom > limits.minZoom, 'Start closer than the whole-hull overview');
        assert.ok(Number.isInteger(initial.zoom / density), 'The starting pixel grid must not use fractional CSS scaling');
        assert.ok(initial.zoom <= limits.maxZoom);
        assert.ok(Math.abs(initial.center.y - ship.floorDeck(0).walkY) < 100);
    }
});
