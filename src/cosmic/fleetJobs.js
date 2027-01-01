import {planets,planetById} from './data.js';
import {MATERIALS,RAW_MATERIALS} from './craftingRecipes.js';
import {CARGO_NAMES,shipmentCargoType,planetSupplyMaterials} from './interplanetaryConfig.js';

export const fleetLocation=id=>id==='earth'?'Earth':planetById[id]?.name??'Unassigned';
export const fleetJobKey=route=>!route?.source?'':route.mode==='supply'
    ?`supply:${route.destination}:${route.materialId}`:`export:${route.source}`;
export function supplySources(sim,materialId,destination){
    const source=RAW_MATERIALS[materialId]?.planetId;
    return ['earth',...(source&&source!==destination&&sim.planets[source]?.owned?[source]:[])];
}
export function fleetJobs(sim){
    const jobs=[];
    for(const p of planets.filter(p=>sim.planets[p.id].owned)){
        const route={source:p.id,destination:'earth',mode:'export',materialId:null};
        jobs.push({id:fleetJobKey(route),label:`${p.name} exports → Earth`,route,
            cargo:CARGO_NAMES[shipmentCargoType(p,'export')],sources:[p.id]});
        if(!sim.crafting.unlocked)continue;
        for(const material of planetSupplyMaterials(p)){
            const d=sim.network.supplyOffer(p.id,material);
            if(d.completed||!sim.workshop.accessible(d.materialId))continue;
            const supply={source:'earth',destination:p.id,mode:'supply',materialId:d.materialId};
            jobs.push({id:fleetJobKey(supply),label:`${MATERIALS[d.materialId].name} → ${p.name}`,route:supply,
                cargo:CARGO_NAMES[shipmentCargoType(p,'supply',d.materialId)],sources:supplySources(sim,d.materialId,p.id)});
        }
    }
    return jobs;
}
export function fleetJobReason(sim,ship,route){
    const reason=sim.network.compatibility(ship,route.source,route.destination,route.mode,route.materialId);
    if(reason)return reason;
    if(route.mode==='supply'){
        const request=sim.network.supplyOffer(route.destination,route.materialId);
        if(!request)return 'This planet does not use that supply.';
        if(request.completed)return 'Supply used this cycle. Choose another job.';
    }
    return '';
}
