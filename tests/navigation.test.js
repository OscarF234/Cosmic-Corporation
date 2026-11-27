import test from 'node:test';
import assert from 'node:assert/strict';
import { Navigation } from '../src/game/simulation/Navigation.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { site } from '../src/game/data/site.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';

const length = (start, path) => path.reduce((total, point, index) => {
    const previous = index ? path[index - 1] : start;
    return total + Math.hypot(point.x - previous.x, point.y - previous.y);
}, 0);

test('open floor uses a direct diagonal instead of a staircase of waypoints', () => {
    const navigation = new Navigation({ x: 0, y: 0, width: 200, height: 200 }, []);
    const from = { x: 20, y: 30 }, to = { x: 170, y: 150 };
    assert.deepEqual(navigation.findPath(from, to), [to]);
});

test('navigation uses doorways and avoids furniture and occupied queue spaces', () => {
    const navigation = new Navigation({ x: 0, y: 0, width: 220, height: 220 }, [
        { x: 0, y: 90, width: 86, height: 8 }, { x: 124, y: 90, width: 96, height: 8 },
        { x: 95, y: 130, width: 30, height: 40 }
    ]);
    const from = { x: 30, y: 30 }, to = { x: 160, y: 190 };
    const queue = [{ x: 130, y: 160, width: 8, height: 8 }];
    const path = navigation.findPath(from, to, queue);
    assert.ok(path && path.length > 1);
    let previous = from;
    for (const point of path) {
        assert.ok(navigation.canWalk(previous, point, queue));
        previous = point;
    }
    assert.ok(length(from, path) < 300);
});

test('an unreachable destination returns no route instead of crossing a wall', () => {
    const navigation = new Navigation({ x: 0, y: 0, width: 200, height: 200 }, [
        { x: 0, y: 90, width: 200, height: 8 }
    ]);
    assert.equal(navigation.findPath({ x: 50, y: 30 }, { x: 50, y: 150 }), null);
});

test('shoppers and stockers take shorter routes through the warehouse', () => {
    const simulation = new BusinessSimulation(site, createWarehouseLayout(site.warehouse.width, site.warehouse.height));
    const customer = simulation.customers[0];
    simulation.customers = [customer];
    Object.assign(customer, simulation.appleQueuePosition(0), { hasApple: true, state: 'shopping' });
    simulation.appleLanes[0].queue = [customer.id];
    const start = { x: customer.x, y: customer.y };
    assert.ok(simulation.joinCheckout(customer));
    assert.ok(length(start, customer.route) < 550, 'Shopper took a detour around the whole checkout room');
    let previous = start;
    for (const point of customer.route) {
        assert.ok(simulation.navigation.canWalk(previous, point), 'Checkout route must use clear floor');
        previous = point;
    }
    assert.ok(length(simulation.operations.supplyPoint, simulation.operations.deliveryRoute.slice(1)) < 850,
        'Stocker took a detour around the warehouse perimeter');
});
