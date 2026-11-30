import { planets, headquarters } from './data.js';
import { createOrbits, orbitBounds, orbitPosition } from './spaceMotion.js';
import { ECONOMY } from './economyConfig.js';

// Reveal the next destination and the next system after establishing its
// predecessor. Economic access remains governed by the simulation's offers.
export function revealedMapPlanets(simulation) {
    const furthest = planets.findLastIndex(planet => simulation.planets[planet.id].owned);
    const next = Math.max(2, furthest + 2);
    const perSystem=ECONOMY.expansion.worldsPerSystem;
    const count = furthest >= perSystem-1 ? Math.max(next, Math.ceil((furthest + 2) / perSystem) * perSystem) : next;
    return planets.slice(0, count);
}

export function mapPlanetRevealed(simulation, id) {
    return revealedMapPlanets(simulation).some(planet => planet.id === id);
}

export const discoveryMapKey = simulation => planets.map(planet => simulation.planets[planet.id].owned ? '1' : '0').join('');

// Presentation orbits restart within each system. Economic route distances,
// ownership and research still come from the unchanged simulation data.
export function createDiscoveryOrbits() {
    return createOrbits(planets, headquarters);
}

export function relevantMapSystem(simulation, selectedId) {
    return planets.find(p=>p.id===selectedId)?.system
        ?? planets.findLast(p=>simulation.planets[p.id].owned)?.system ?? planets[0].system;
}

export function discoveryMapView(simulation, orbits, width, height, density = 1, options = {}) {
    const system=options.system??relevantMapSystem(simulation);
    const visible = revealedMapPlanets(simulation).filter(p=>p.system===system);
    const bounds = orbitBounds(visible, orbits, headquarters);
    const small = width / density < 700;
    const topInset=width/density<=900?210:128;
    const points=[headquarters,...visible.map(p=>({...orbitPosition(orbits.get(p.id),options.seconds??0,headquarters),radius:p.radius}))];
    const left=Math.min(...points.map(p=>p.x-p.radius*1.4-24)),right=Math.max(...points.map(p=>p.x+p.radius*1.4+24));
    const top=Math.min(...points.map(p=>p.y-p.radius*1.4-24)),bottom=Math.max(...points.map(p=>p.y+p.radius*1.4+48));
    // Fit the current system's actual positions, with a readable lower bound.
    // No future unlock can shrink the view to a thirty-orbit overview.
    const fitZoom=Math.max((small?.32:.35)*density,Math.min(1.05*density,
        (width-64*density)/(right-left),(height-(topInset+24)*density)/(bottom-top)));
    const center={x:(left+right)/2,y:(top+bottom)/2-topInset*density/(2*fitZoom)};
    const selected=visible.find(p=>p.id===options.selectedId);
    if(selected) {
        const point=orbitPosition(orbits.get(selected.id),options.seconds??0,headquarters);
        const radius=selected.radius*1.4*fitZoom/density;
        const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
        center.x=clamp(center.x,point.x-(width/density/2-radius-24)*density/fitZoom,
            point.x+(width/density/2-radius-24)*density/fitZoom);
        // Preserve readable size even in a short window, but keep the selected
        // planet and its label fully above the management dock and below HUD.
        center.y=clamp(center.y,point.y-(height/density/2-radius-36)*density/fitZoom,
            point.y+(height/density/2-topInset-radius-12)*density/fitZoom);
    }
    const owned = planets.filter(planet => simulation.planets[planet.id].owned).length;
    return { system,visible,bounds,small,topInset,fitZoom,minZoom:(small?.32:.35)*density,
        center,
        maxZoom:Math.max(fitZoom,(2.4+Math.min(owned,6)*.1)*density) };
}
