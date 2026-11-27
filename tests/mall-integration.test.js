import test from 'node:test';
import assert from 'node:assert/strict';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { captureSave, restoreSave } from '../src/game/simulation/saveGame.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { parkingLevels, getParkingSpots } from '../src/game/data/parking.js';
import { projectWorld, unprojectWorld, projectedBounds, fixturePolygon, polygonContains } from '../src/game/rendering/mallProjection.js';
import { pointerToWorld } from '../src/game/ui/fixtureInteractions.js';
import { fitStoreCamera } from '../src/game/ui/storeCamera.js';

const newMall = () => new BusinessSimulation(site, createWarehouseLayout());
const inside = (point, rect) => point.x > rect.x && point.x < rect.x + rect.width
    && point.y > rect.y && point.y < rect.y + rect.height;

test('legacy version-1 saves retain all purchased cashiers and progress when the butcher gets its own register', () => {
    for (const count of [1, 2, 3, 4]) {
        const original = captureSave(newMall());
        original.cashiers = count;
        original.money = 123456.75;
        original.sales = 427;
        original.advertisingLevel = 3;
        original.checkoutLevel = 2;
        original.stalls[0].levels = { ...original.stalls[0].levels, product: 150, workers: 1, servers: 2, cashiers: 2 };
        original.stalls.push({ type: 'meat', levels: { ...original.stalls[0].levels, product: 100, cashiers: 0 }, stock: 9 });
        const restored = newMall();
        restoreSave(restored, original);
        assert.deepEqual(captureSave(restored), original);
        assert.equal(restored.cashiersBuilt, count);
        assert.equal(restored.checkouts.length, count + 1);
        assert.equal(restored.stalls[1].operations.cashiers.length, 1);
        assert.equal(restored.checkouts.filter(checkout => checkout.stallIndex === 1).length, 1);
        assert.equal(new Set(restored.employees.map(person => person.id)).size, restored.employees.length);
    }
});

test('customers enter from parking, use their own shop checkout and return through the shared corridor', () => {
    const simulation = newMall();
    simulation.money = 1000;
    simulation.buildStall();
    const seen = new Map();
    for (let frame = 0; frame < 150 * 30; frame++) {
        const previous = new Map(simulation.customers.map(person => [person.id, { x: person.x, y: person.y }]));
        simulation.update(1 / 30);
        for (const customer of simulation.customers) {
            const record = seen.get(customer.id) ?? { entered: false, returned: false, paid: false };
            seen.set(customer.id, record);
            const local = { x: customer.x - site.warehouse.x, y: customer.y - site.warehouse.y };
            if (inside(local, simulation.layout.corridor)) {
                if (customer.hasPaid) record.returned = true;
                else record.entered = true;
            }
            const stallIndex = simulation.appleLanes[customer.appleLane].stallIndex;
            if (customer.state !== 'arriving' && !customer.hasPaid) {
                assert.equal(inside(local, simulation.layout.stores[1 - stallIndex]), false,
                    'Customers should not cut through the other shop');
            }
            if (customer.state === 'checkingOut') {
                assert.equal(customer.checkout.stallIndex, stallIndex);
                record.paid = true;
                record.store = stallIndex;
            }
            if (previous.has(customer.id)) assert.ok(simulation.navigation.canStep(previous.get(customer.id), customer),
                'Movement segment crossed a wall, display or decoration');
            assert.ok(simulation.layout.storageRooms.every(room => !inside(local, room)));
        }
    }
    const complete = [...seen.values()].filter(record => record.entered && record.paid && record.returned);
    assert.ok(complete.some(record => record.store === 0));
    assert.ok(complete.some(record => record.store === 1));
    assert.ok(simulation.traffic.completedTrips > 10);
});

test('closed butcher doorway cannot be crossed and opens when built', () => {
    const simulation = newMall();
    const from = simulation.world(simulation.layout.entranceX, 266);
    const to = simulation.world(simulation.layout.stores[1].entrance.x, 266);
    assert.equal(simulation.navigation.findPath(from, to), null);
    simulation.money = 100;
    simulation.buildStall();
    assert.deepEqual(simulation.navigation.findPath(from, to), [to]);
});

test('raised fixture tops remain clickable through the angled camera after panning and zooming', () => {
    const shelf = createWarehouseLayout().shelf;
    const rect = { ...shelf, x: shelf.x + site.warehouse.x, y: shelf.y + site.warehouse.y };
    const top = projectWorld(rect.x + rect.width / 2, rect.y + rect.height / 2, 30);
    // A simple inverse ground-plane click would miss the raised display entirely.
    assert.equal(inside(unprojectWorld(top), rect), false);
    for (const zoom of [0.8, 2, 5]) {
        const camera = { x: 0, y: 0, width: 1600, height: 1000, scrollX: 400, scrollY: 100, zoom };
        const pointer = { x: camera.width / 2 + (top.x - camera.scrollX - camera.width / 2) * zoom,
            y: camera.height / 2 + (top.y - camera.scrollY - camera.height / 2) * zoom };
        assert.ok(polygonContains(pointerToWorld(camera, pointer), fixturePolygon(rect, 30)));
    }
});

test('mall overview fits phones, tablets and desktops, and parking exposes only the ground level', () => {
    const view = projectedBounds(site.view);
    for (const [cssWidth, cssHeight] of [[375, 812], [812, 375], [1024, 768], [1920, 1080]]) {
        const frame = fitStoreCamera(view, cssWidth * 2, cssHeight * 2, 0.5);
        const left = ((view.x - frame.center.x) * frame.zoom + cssWidth) / 2;
        const top = ((view.y - frame.center.y) * frame.zoom + cssHeight) / 2;
        assert.ok(left >= 15.9 && top >= 67.9);
        assert.ok(left + view.width * frame.zoom / 2 <= cssWidth - 15.9);
        assert.ok(top + view.height * frame.zoom / 2 <= cssHeight - 15.9);
    }
    assert.deepEqual(parkingLevels.map(level => level.id), ['ground']);
    assert.equal(getParkingSpots(site).length, 24);
    assert.ok(getParkingSpots(site).every(spot => spot.levelId === 'ground'));
    assert.deepEqual(getParkingSpots(site, 'unbuilt-level'), []);
});
