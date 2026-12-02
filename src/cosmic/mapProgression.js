import { planets, headquarters } from './data.js';
import { createOrbits, orbitBounds, orbitPosition } from './spaceMotion.js';
// Every destination can be previewed from the beginning. Visibility never
// grants ownership or bypasses the simulation's expansion requirements.
export function revealedMapPlanets() {
    return planets.slice();
}

export function mapPlanetRevealed(simulation, id) {
    return revealedMapPlanets(simulation).some(planet => planet.id === id);
}

export const discoveryMapKey = simulation => planets.map(planet => simulation.planets[planet.id].owned ? '1' : '0').join('');

// Presentation orbits restart within each system. Economic route distances,
// ownership and research still come from the unchanged simulation data.
export function createDiscoveryOrbits(mode='system') {
    if(mode!=='all')return createOrbits(planets, headquarters);
    // One spacious Earth-centered track per world. Staggered starting angles
    // spread the destinations around Earth instead of lining them up.
    const goldenAngle=Math.PI*(3-Math.sqrt(5));
    return new Map(planets.map((planet,index)=>[planet.id,{
        radius:500+index*480,flattening:.45,
        phase:-Math.PI/2+index*goldenAngle,
        speed:Math.PI*2/(480+index*90)
    }]));
}

export function relevantMapSystem(simulation, selectedId) {
    return planets.find(p=>p.id===selectedId)?.system
        ?? planets.findLast(p=>simulation.planets[p.id].owned)?.system ?? planets[0].system;
}

export function discoveryMapView(simulation, orbits, width, height, density = 1, options = {}) {
    const all=options.mode==='all';
    const system=options.system??relevantMapSystem(simulation);
    const visible = revealedMapPlanets(simulation).filter(p=>all||p.system===system);
    const displayOrbits=all?createDiscoveryOrbits('all'):orbits;
    const positions=all?new Map([['earth',{x:headquarters.x,y:headquarters.y}],...visible.map(p=>[p.id,orbitPosition(displayOrbits.get(p.id),options.seconds??0,headquarters)])]):null;
    const small = width / density < 700;
    const topInset=width/density<=900?210:128;
    const bottomInset=all?32:small?104:64;
    const points=[headquarters,...visible.map(p=>({...positions?.get(p.id)??orbitPosition(orbits.get(p.id),options.seconds??0,headquarters),radius:p.radius}))];
    const envelope=orbitBounds(visible,displayOrbits,headquarters);
    const left=all?envelope.x-24:Math.min(...points.map(p=>p.x-p.radius*1.4-24)),right=all?envelope.x+envelope.width+24:Math.max(...points.map(p=>p.x+p.radius*1.4+24));
    const top=all?envelope.y-24:Math.min(...points.map(p=>p.y-p.radius*1.4-24)),bottom=all?envelope.y+envelope.height+72:Math.max(...points.map(p=>p.y+p.radius*1.4+48));
    const bounds=all?{x:left,y:top,width:right-left,height:bottom-top}:envelope;
    // Fit the current system's actual positions, with a readable lower bound.
    // No future unlock can shrink the view to a thirty-orbit overview.
    const fitZoom=Math.max((all?.004:small?.32:.35)*density,Math.min(1.05*density,
        (width-(all?192:64)*density)/(right-left),(height-(topInset+bottomInset)*density)/(bottom-top)));
    const center={x:(left+right)/2+(all?64*density/fitZoom:0),y:(top+bottom)/2-(topInset-bottomInset)*density/(2*fitZoom)};
    const selected=visible.find(p=>p.id===options.selectedId);
    if(selected&&!all) {
        const point=orbitPosition(orbits.get(selected.id),options.seconds??0,headquarters);
        const radius=selected.radius*1.4*fitZoom/density;
        const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
        center.x=clamp(center.x,point.x-(width/density/2-radius-24)*density/fitZoom,
            point.x+(width/density/2-radius-24)*density/fitZoom);
        // Preserve readable size even in a short window, but keep the selected
        // planet and its label fully above the management dock and below HUD.
        center.y=clamp(center.y,point.y-(height/density/2-bottomInset-radius-12)*density/fitZoom,
            point.y+(height/density/2-topInset-radius-12)*density/fitZoom);
    }
    const owned = planets.filter(planet => simulation.planets[planet.id].owned).length;
    return { system,visible,positions,orbits:displayOrbits,bounds,small,topInset,bottomInset,fitZoom,minZoom:all?fitZoom*.7:(small?.32:.35)*density,
        center,
        maxZoom:Math.max(fitZoom,(2.4+Math.min(owned,6)*.1)*density) };
}
