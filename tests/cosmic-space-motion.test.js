import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrbits, orbitPosition, orbitBounds, cargoPoint, cargoFlightPoint} from '../src/cosmic/spaceMotion.js';
import {planets, headquarters} from '../src/cosmic/data.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';

test('orbital bands stay separated over complete independent periods and within fitted bounds', () => {
    const orbits = createOrbits(planets, headquarters), bounds = orbitBounds(planets, orbits, headquarters);
    assert.equal(new Set([...orbits.values()].map(o => o.speed)).size, 3);
    const before = structuredClone(planets);
    for (let seconds = 0; seconds < 12000; seconds += 7) {
        for (const planet of planets) {
            const p = orbitPosition(orbits.get(planet.id), seconds, headquarters);
            const margin = planet.radius * 1.4;
            assert.ok(p.x-margin >= bounds.x && p.x+margin <= bounds.x+bounds.width);
            assert.ok(p.y-margin >= bounds.y && p.y+margin <= bounds.y+bounds.height);
            assert.ok(Math.hypot(p.x-headquarters.x,p.y-headquarters.y) > planet.radius+headquarters.radius+20);
            for (const other of planets.filter(o => o.system === planet.system && o.id !== planet.id)) {
                const q = orbitPosition(orbits.get(other.id), seconds, headquarters);
                assert.ok(Math.hypot(p.x-q.x,p.y-q.y) > planet.radius+other.radius+12);
            }
        }
    }
    assert.deepEqual(planets, before, 'Visual orbits must not mutate shared configuration');
});

test('motion is continuous, frame-rate independent, and closes each orbit', () => {
    const orbit = createOrbits(planets,headquarters).get('venus');
    const start = orbitPosition(orbit,0,headquarters);
    const end = orbitPosition(orbit,Math.PI*2/orbit.speed,headquarters);
    assert.ok(Math.hypot(start.x-end.x,start.y-end.y)<1e-9);
    const p = orbitPosition(orbit,100,headquarters), q = orbitPosition(orbit,100+1/60,headquarters);
    const distance=Math.hypot(p.x-q.x,p.y-q.y);
    assert.ok(distance>.04 && distance<.1, 'Noticeable drift stays smooth between frames');
});

test('cargo attaches to a moving source and arrives exactly at the stationary HQ', () => {
    const orbits=createOrbits(planets,headquarters);
    for (let seconds=0;seconds<1800;seconds+=30) {
        const source=orbitPosition(orbits.get('venus'),seconds,headquarters);
        const start=cargoPoint(source,headquarters,0), end=cargoPoint(source,headquarters,1);
        assert.equal(start.x,source.x);assert.equal(start.y,source.y);
        assert.equal(end.x,headquarters.x);assert.equal(end.y,headquarters.y);
        const mid=cargoPoint(source,headquarters,.5);
        assert.ok(Number.isFinite(mid.angle));
        const next=cargoPoint(source,headquarters,.5001);
        assert.ok(Math.abs(Math.atan2(next.y-mid.y,next.x-mid.x)-mid.angle)<.001);
    }
});

test('the same ship delivers, visibly returns to its moving planet, and departs again', () => {
    const simulation = new CosmicSimulation();
    const orbit = createOrbits(planets, headquarters).get('venus');
    const ship = simulation.planets.venus.ships[0], id = ship.id;
    const position = seconds => orbitPosition(orbit, seconds, headquarters);
    assert.equal(cargoFlightPoint(position(0), headquarters, ship, 0), null);
    simulation.advance(4);
    const deliveryTime = ship.arrivesAt;
    const outboundEnd = cargoFlightPoint(position(deliveryTime), headquarters, ship, deliveryTime);
    assert.equal(outboundEnd.x, headquarters.x);
    assert.equal(outboundEnd.y, headquarters.y);
    simulation.advance(deliveryTime - simulation.elapsed);
    assert.equal(ship.state, 'returning');
    const cash = simulation.money;
    const returnStart = cargoFlightPoint(position(simulation.elapsed), headquarters, ship, simulation.elapsed);
    assert.equal(returnStart.x, outboundEnd.x);
    assert.equal(returnStart.y, outboundEnd.y);
    const returnTime = ship.arrivesAt;
    const midpointTime = (ship.departedAt + returnTime) / 2;
    const midpoint = cargoFlightPoint(position(midpointTime), headquarters, ship, midpointTime);
    assert.ok(Math.hypot(midpoint.x - headquarters.x, midpoint.y - headquarters.y) > 20);
    const returnEnd = cargoFlightPoint(position(returnTime), headquarters, ship, returnTime);
    assert.ok(Math.hypot(returnEnd.x-position(returnTime).x, returnEnd.y-position(returnTime).y) < 1e-9);
    simulation.advance(returnTime - simulation.elapsed);
    assert.equal(simulation.money, cash, 'Returning never earns a second delivery');
    assert.equal(cargoFlightPoint(position(returnTime), headquarters, ship, returnTime), null);
    simulation.advance(1);
    assert.equal(ship.state, 'outbound');
    assert.equal(ship.id, id);
    const nextStart = cargoFlightPoint(position(ship.departedAt), headquarters, ship, ship.departedAt);
    assert.equal(nextStart.x, position(ship.departedAt).x);
    assert.equal(nextStart.y, position(ship.departedAt).y);
});
