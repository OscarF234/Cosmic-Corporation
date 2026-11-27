import test from 'node:test';
import assert from 'node:assert/strict';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { SpaceshipRenderer } from '../src/game/rendering/SpaceshipRenderer.js';
import { shipFloors, shipView, spaceship } from '../src/game/data/spaceship.js';

test('busy elevator queues stay aboard and every shop continues serving customers', () => {
    const ship = new ShipSimulation(); ship.money = 1e9;
    while (ship.buildStall()) {} ship.buyShip(); while (ship.buildStall()) {}
    while (ship.buyAdvertising()) {}
    const served = new Set(); let sawLongQueue = false;
    for (let frame = 0; frame < 1500 * 30; frame++) {
        ship.update(1 / 30);
        for (const person of ship.customers) {
            if (person.hasPaid) served.add(person.stallIndex);
            if (person.state !== 'waitingLift') continue;
            assert.ok(person.x >= spaceship.airlockX + 20, 'No elevator queue may spill onto the gangway');
            const queue = ship.agents.filter(p => p.state === 'waitingLift' && p.floor === person.floor && p.liftId === person.liftId);
            if (queue.length >= 5) sawLongQueue = true;
        }
    }
    assert.ok(sawLongQueue, 'Exercise congestion with the starting one-seat lifts');
    assert.equal(served.size, 7, 'Queues cannot deadlock a department');
    assert.ok(ship.shuttle.visits > 10);
});

test('departing shoppers wait apart and board one at a time without stacking at the airlock', () => {
    const ship = new ShipSimulation(); ship.customers = [];
    for (let i = 0; i < 8; i++) {
        ship.spawnCustomer();
        Object.assign(ship.customers.at(-1), { state: 'waitingDeparture', hasPaid: true, departureSince: i,
            x: 334 + i * 28 });
    }
    ship.shuttle.phase = 'departing';
    for (let frame = 0; frame < 240; frame++) for (const person of ship.customers) ship.updateCustomer(person, 1 / 30);
    const waiting = [...ship.customers].sort((a, b) => a.x - b.x);
    for (let i = 1; i < waiting.length; i++) assert.ok(waiting[i].x - waiting[i - 1].x >= 28);
    ship.shuttle.phase = 'docked';
    for (let frame = 0; frame < 600; frame++) {
        for (const person of ship.customers) ship.updateCustomer(person, 1 / 30);
        const boarding = ship.customers.filter(p => p.state === 'boardingShip').sort((a, b) => a.x - b.x);
        for (let i = 1; i < boarding.length; i++) assert.ok(boarding[i].x - boarding[i - 1].x >= 26);
    }
    assert.ok(ship.customers.every(p => p.state === 'gone'));
});

test('shop frames fit behind the hull border and shuttle art clears both docking rails', () => {
    const rects = [];
    const graphics = () => ({ setDepth() { return this; }, setPosition() { return this; }, clear() { return this; },
        fillStyle() { return this; }, fillRect(x, y, w, h) { rects.push({ x, y, w, h }); return this; }, destroy() {} });
    const scene = { add: { graphics, text() { return { setDepth() { return this; }, destroy() {} }; } } };
    const ship = new ShipSimulation(); ship.money = 1e9;
    const renderer = new SpaceshipRenderer(scene);
    do {
        for (const deck of shipFloors(ship)) {
            rects.length = 0; renderer.drawEnvironment(ship);
            const width = deck.width + (ship.stalls[deck.shopIndex]?.expansion ?? 0) * 180;
            const border = rects.find(r => r.x === deck.x - 12 && r.y === deck.y - 18);
            assert.equal(border.x + border.w, deck.x + width + 12);
        }
        rects.length = 0; renderer.drawShuttle(ship.shuttle, 0);
        assert.ok(Math.min(...rects.map(r => r.y)) >= ship.shuttle.y - 60);
        assert.ok(Math.max(...rects.map(r => r.y + r.h)) < ship.shuttle.y + 48);
        assert.ok(Math.max(...rects.map(r => r.x + r.w)) < 156, 'Shuttle clears the hull-side docking collar');
        assert.ok(shipView(ship).width > shipFloors(ship).at(-1).x);
    } while (ship.buildStall());
});
