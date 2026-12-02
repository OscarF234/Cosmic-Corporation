import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, headquarters } from '../src/cosmic/data.js';
import { orbitPosition } from '../src/cosmic/spaceMotion.js';
import { revealedMapPlanets, mapPlanetRevealed, createDiscoveryOrbits, discoveryMapView } from '../src/cosmic/mapProgression.js';

test('all planets can be previewed from a fresh save without changing economic access', () => {
    const simulation=new CosmicSimulation(),before=simulation.capture();
    assert.deepEqual(revealedMapPlanets(simulation).map(p=>p.id),planets.map(p=>p.id));
    for(const planet of planets)assert.equal(mapPlanetRevealed(simulation,planet.id),true);
    assert.equal(mapPlanetRevealed(simulation,'invalid'),false);
    assert.deepEqual(simulation.capture(),before);
    assert.equal(simulation.planetOffer(planets.at(-1).id).canBuy,false);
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
        assert.equal(mars.bounds.width,opening.bounds.width);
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

test('all-planets view fits every distinct world and Earth on screen without changing route data',()=>{
    const s=new CosmicSimulation(),before=s.capture(),original=structuredClone(planets);
    for(const [width,height]of [[3840,1560],[2560,1040]])for(const seconds of [0,77,240,480,1000,5000]){
        const view=discoveryMapView(s,createDiscoveryOrbits(),width,height,2,{mode:'all',seconds});
        assert.equal(view.visible.length,30);assert.equal(view.positions.size,31);
        const bodies=[headquarters,...planets].map(p=>{
            const pos=view.positions.get(p.id),radius=p.radius*1.4*view.fitZoom/2;
            const x=(pos.x-view.center.x)*view.fitZoom/2+width/4,y=(pos.y-view.center.y)*view.fitZoom/2+height/4;
            assert.ok(x-radius>=0&&x+radius<=width/2,p.id);assert.ok(y-radius>=view.topInset&&y+radius<=height/2-view.bottomInset,p.id);
            return {id:p.id,x,y,radius};
        });
        for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++)assert.ok(Math.hypot(bodies[i].x-bodies[j].x,bodies[i].y-bodies[j].y)>bodies[i].radius+bodies[j].radius);
    }
    assert.deepEqual(s.capture(),before);assert.deepEqual(planets,original);
});

test('the all-planets overview moves every world around Earth on separated orbital tracks',()=>{
    const orbits=createDiscoveryOrbits('all'),groups=new Map();
    for(const orbit of orbits.values())groups.set(orbit.radius,(groups.get(orbit.radius)??0)+1);
    assert.equal(groups.size,30);assert.ok([...groups.values()].every(count=>count===1));
    const radii=[...groups.keys()];for(let i=1;i<radii.length;i++)assert.ok(radii[i]-radii[i-1]>=480);
    for(const planet of planets){
        const orbit=orbits.get(planet.id),start=orbitPosition(orbit,0,headquarters),moved=orbitPosition(orbit,60,headquarters),end=orbitPosition(orbit,Math.PI*2/orbit.speed,headquarters);
        assert.ok(Math.hypot(start.x-moved.x,start.y-moved.y)>10);
        assert.ok(Math.hypot(start.x-end.x,start.y-end.y)<1e-8);
    }
    for(let seconds=0;seconds<6000;seconds+=31){
        const bodies=[headquarters,...planets.map(p=>({...p,...orbitPosition(orbits.get(p.id),seconds,headquarters)}))];
        for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++)assert.ok(Math.hypot(bodies[i].x-bodies[j].x,bodies[i].y-bodies[j].y)>1.4*(bodies[i].radius+bodies[j].radius),`${bodies[i].id}, ${bodies[j].id}`);
    }
});
