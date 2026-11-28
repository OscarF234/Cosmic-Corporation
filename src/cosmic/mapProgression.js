import { planets, headquarters } from './data.js';
import { createOrbits, orbitBounds } from './spaceMotion.js';

// Show the next destination during the opening. Europa reveals the whole outer
// frontier together; research and expedition requirements still govern buying.
export function revealedMapPlanets(simulation) {
    const outerKnown = planets.slice(3).some(planet => simulation.planets[planet.id].owned);
    const count = simulation.planets.europa.owned || outerKnown ? planets.length
        : simulation.planets.mars.owned ? 3 : 2;
    return planets.slice(0, count);
}

export function mapPlanetRevealed(simulation, id) {
    return revealedMapPlanets(simulation).some(planet => planet.id === id);
}

export const discoveryMapKey = simulation => planets.map(planet => simulation.planets[planet.id].owned ? '1' : '0').join('');

// Both regions share one discovery map, with distinct outer orbital bands.
// Copies keep the simulation's system/research definitions unchanged.
export function createDiscoveryOrbits() {
    return createOrbits(planets.map(planet => ({ ...planet, system: 'discovery-map' })), headquarters);
}

export function discoveryMapView(simulation, orbits, width, height, density = 1) {
    const visible = revealedMapPlanets(simulation);
    const bounds = orbitBounds(visible, orbits, headquarters);
    const small = width / density < 700;
    const fitZoom = Math.max(.05, Math.min((width - 50 * density) / bounds.width,
        (height - (small ? 115 : 215) * density) / bounds.height));
    const owned = planets.filter(planet => simulation.planets[planet.id].owned).length;
    return { visible, bounds, small, fitZoom, minZoom: fitZoom,
        maxZoom: Math.max(fitZoom, 2.4 + owned * .2) };
}
