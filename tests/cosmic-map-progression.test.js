import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, headquarters } from '../src/cosmic/data.js';
import { orbitPosition } from '../src/cosmic/spaceMotion.js';
import { revealedMapPlanets, mapPlanetRevealed, createDiscoveryOrbits, discoveryMapView } from '../src/cosmic/mapProgression.js';

test('the opening reveals the next destination and Europa reveals planets four through six together', () => {
    const simulation = new CosmicSimulation();
    const ids = () => revealedMapPlanets(simulation).map(planet => planet.id);
    assert.deepEqual(ids(), ['venus', 'mars']);
    assert.equal(mapPlanetRevealed(simulation, 'aurora'), false);
    simulation.planets.mars.owned = true;
    assert.deepEqual(ids(), ['venus', 'mars', 'europa']);
    simulation.planets.europa.owned = true;
    assert.deepEqual(ids(), planets.map(planet => planet.id));
    assert.equal(simulation.canAccess('aurora'), false, 'Revealing a destination does not grant its research');
    simulation.planets.europa.owned = false;
    simulation.planets.aurora.owned = true;
    assert.equal(mapPlanetRevealed(simulation, 'aurora'), true, 'Previously owned worlds remain visible');
});

test('zoom-out bounds expand with discoveries on desktop and phone and shrink after reset', () => {
    for (const [width, height] of [[2400, 1400], [780, 1100]]) {
        const simulation = new CosmicSimulation(), orbits = createDiscoveryOrbits();
        const view = () => discoveryMapView(simulation, orbits, width, height, 2);
        const opening = view();
        simulation.planets.mars.owned = true;
        const mars = view();
        simulation.planets.europa.owned = true;
        const europa = view();
        assert.ok(mars.bounds.width > opening.bounds.width && europa.bounds.width > mars.bounds.width);
        assert.ok(mars.minZoom < opening.minZoom && europa.minZoom < mars.minZoom);
        assert.ok(mars.maxZoom > opening.maxZoom && europa.maxZoom > mars.maxZoom);
        for (const result of [opening, mars, europa]) assert.ok(result.maxZoom >= result.minZoom && result.minZoom > 0);
        simulation.restore(new CosmicSimulation().capture());
        assert.deepEqual(view(), opening);
    }
});

test('all six revealed planets have distinct non-overlapping orbits without changing shared configurations', () => {
    const original = structuredClone(planets), orbits = createDiscoveryOrbits();
    assert.equal(new Set([...orbits.values()].map(orbit => orbit.radius)).size, 6);
    for (let seconds = 0; seconds < 6000; seconds += 29) {
        for (let i = 0; i < planets.length; i++) for (let j = i + 1; j < planets.length; j++) {
            const a = orbitPosition(orbits.get(planets[i].id), seconds, headquarters);
            const b = orbitPosition(orbits.get(planets[j].id), seconds, headquarters);
            assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > planets[i].radius + planets[j].radius + 12);
        }
    }
    assert.deepEqual(planets, original);
});
