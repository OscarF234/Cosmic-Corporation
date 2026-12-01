import {planets,planetById,departmentById} from './data.js';
import {freshPlanet} from './simulation.js';
import {RECIPE_BY_ID,RAW_PRODUCTS} from './manufacturingRecipes.js';
import {createUniverse1State} from './universe1.js';

// Input has passed the complete historical validator. Retire unsupported lines
// without paying, repricing, deleting their source data, or selling their stock.
export function migrateUniverse1Save(input){
    const save=structuredClone(input),s=save.state,previous=structuredClone(s);
    s.retired={savedAt:save.savedAt,state:previous};
    s.planets=Object.fromEntries(planets.map(p=>[p.id,previous.planets[p.id]??freshPlanet(p)]));
    s.universe1=createUniverse1State();
    for(const p of planets.filter(p=>p.hidden))if(s.planets[p.id].owned)s.universe1.charters.push(p.id);
    s.recent=s.recent.map(r=>({...r,planets:Object.fromEntries(Object.entries(r.planets).filter(([id])=>planetById[id]))}));
    if(s.boosts)s.boosts.active=s.boosts.active.filter(b=>b.planetId===null||planetById[b.planetId]);
    const known=(id,seen=new Set())=>{
        if(seen.has(id))return false;
        const raw=RAW_PRODUCTS[id];if(raw)return !!s.planets[raw.planetId]?.owned&&s.discoveries.includes(`${raw.department}:${raw.productId}`);
        const recipe=RECIPE_BY_ID[id];return !!recipe&&recipe.ingredients.every(i=>known(i.id,new Set(seen).add(id)));
    };
    if(s.manufacturing){
        const f=s.manufacturing;
        f.allocations=Object.fromEntries(Object.entries(f.allocations).filter(([id])=>planetById[id]));
        for(const key of ['inventory','policies','supply'])f[key]=Object.fromEntries(Object.entries(f[key]).filter(([id])=>known(id)));
        for(const key of ['orders','queue'])f[key]=f[key].filter(job=>known(job.recipe));
        f.repeats=f.repeats.filter(id=>known(id));f.nextMarket=Math.min(f.nextMarket,s.elapsed);
    }
    // Level cap, discovery thresholds, existing unit/lot values and paid upgrades
    // remain unchanged. Completion is derived and seeded quietly on restore.
    s.worldLayoutVersion=4;
    return save;
}
