import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, headquarters } from '../src/cosmic/data.js';
import { orbitPosition } from '../src/cosmic/spaceMotion.js';
import { revealedMapPlanets, mapPlanetRevealed, createDiscoveryOrbits, discoveryMapView } from '../src/cosmic/mapProgression.js';

test('the opening reveals the next destination and the first completed system reveals the next three worlds', () => {
    const simulation = new CosmicSimulation();
    const ids = () => revealedMapPlanets(simulation).map(planet => planet.id);
    assert.deepEqual(ids(), ['venus', 'aurora']);
    assert.equal(mapPlanetRevealed(simulation, 'mars'), false);
    simulation.planets.aurora.owned = true;
    assert.deepEqual(ids(), ['venus', 'aurora', 'cinder']);
    simulation.planets.cinder.owned = true;
    assert.deepEqual(ids(), planets.slice(0,6).map(planet => planet.id));
    assert.equal(simulation.canAccess('mars'), false, 'Revealing a destination does not grant its research');
    simulation.planets.cinder.owned = false;
    simulation.planets.aurora.owned = true;
    assert.equal(mapPlanetRevealed(simulation, 'aurora'), true, 'Previously owned worlds remain visible');
});

test('camera frames one relevant system at a readable scale regardless of total worlds unlocked', () => {
    for (const [width, height] of [[2400, 1400], [780, 1100]]) {
        const simulation = new CosmicSimulation(), orbits = createDiscoveryOrbits();
        const view = () => discoveryMapView(simulation, orbits, width, height, 2,{system:'sol'});
        const opening = view();
        simulation.planets.aurora.owned = true;
        const mars = view();
        simulation.planets.cinder.owned = true;
        const europa = view();
        assert.ok(mars.bounds.width > opening.bounds.width);
        assert.equal(europa.bounds.width,mars.bounds.width,'Revealing another system cannot expand the home-system frame');
        assert.equal(mars.minZoom,opening.minZoom);assert.equal(europa.minZoom,mars.minZoom);
        assert.ok(mars.maxZoom > opening.maxZoom && europa.maxZoom > mars.maxZoom);
        for (const result of [opening, mars, europa]) assert.ok(result.maxZoom >= result.minZoom && result.minZoom > 0);
        for(const p of planets)simulation.planets[p.id].owned=true;
        const complete=view();assert.equal(complete.visible.length,3);assert.equal(complete.bounds.width,mars.bounds.width);
        assert.ok(complete.fitZoom>=.7||complete.small);
        const far=discoveryMapView(simulation,orbits,width,height,2,{system:planets.at(-1).system});
        assert.equal(far.visible.length,3);assert.ok(far.fitZoom>=.64);
        simulation.restore(new CosmicSimulation().capture());
        assert.deepEqual(view(), opening);
    }
});

test('each system has three distinct non-overlapping presentation orbits without changing economic routes', () => {
    const original = structuredClone(planets), orbits = createDiscoveryOrbits();
    assert.equal(new Set([...orbits.values()].map(orbit => orbit.radius)).size, 3);
    for (let seconds = 0; seconds < 6000; seconds += 29) {
        for (let i = 0; i < planets.length; i++) for (let j = i + 1; j < planets.length; j++) {
            if(planets[i].system!==planets[j].system)continue;
            const a = orbitPosition(orbits.get(planets[i].id), seconds, headquarters);
            const b = orbitPosition(orbits.get(planets[j].id), seconds, headquarters);
            assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > planets[i].radius + planets[j].radius + 12);
        }
    }
    assert.deepEqual(planets, original);
});
