import test from 'node:test';
import assert from 'node:assert/strict';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const newMall = () => new BusinessSimulation(site, createWarehouseLayout());

test('both service lines and all checkout slots have distinct, walkable waiting positions', () => {
    const simulation = newMall();
    simulation.money = 10000;
    simulation.buildStall();
    while (simulation.buildCashier()) { /* Check the fully furnished floor. */ }
    for (const lanes of simulation.layout.stallLanes) {
        const slots = lanes.flatMap(lane => lane.slots).map(point => simulation.world(point.x, point.y));
        for (const [index, point] of slots.entries()) {
            assert.ok(simulation.navigation.canWalk(point, point), 'A queue slot intersects a fixture clearance');
            for (const other of slots.slice(index + 1)) assert.ok(gap(point, other) >= 22);
        }
    }
    for (const checkout of simulation.checkouts) {
        for (const point of checkout.slots) assert.ok(simulation.navigation.canWalk(point, point));
        for (let i = 1; i < checkout.slots.length; i++) assert.ok(gap(checkout.slots[i - 1], checkout.slots[i]) >= 22);
    }
});

test('mall entrance keeps incoming and departing shoppers in separate streams', () => {
    const simulation = newMall();
    assert.ok(gap(simulation.arrivalEntrance, simulation.departureEntrance) >= 20);
    assert.ok(gap(simulation.arrivalInside, simulation.departureInside) >= 20);
    assert.ok(simulation.navigation.canWalk(simulation.arrivalInside, simulation.doorInside));
    assert.ok(simulation.navigation.canStep(simulation.departureInside, simulation.departureEntrance));
});

test('local spacing separates overlapping walkers without displacing a waiting shopper', () => {
    const simulation = newMall();
    const at = simulation.world(410, 330);
    const waiting = { id: 50, ...at, state: 'appleQueued', walking: false };
    const moving = { id: 51, ...at, state: 'toApples', walking: true };
    const another = { id: 52, ...at, state: 'leaving', walking: true };
    simulation.customers = [waiting, moving, another];
    for (let frame = 0; frame < 30; frame++) simulation.separateWalkers(1 / 30);
    assert.deepEqual({ x: waiting.x, y: waiting.y }, at);
    assert.ok(gap(moving, another) >= 17.9);
});
