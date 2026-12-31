import {planetById} from './data.js';
import {planetIdentity} from './interplanetaryConfig.js';
import {MATERIALS} from './craftingRecipes.js';
export {createManualFleetUI as createFleetUI} from './fleetManualUI.js';
const count=n=>Number(n??0).toLocaleString('en-US',{maximumFractionDigits:1});

export function planetNetworkSummary(sim,world){
    const identity=planetIdentity(planetById[world]),d=sim.network.demand(world);
    return `${identity.name} · ${sim.network.assigned(world).length} export ships · ${MATERIALS[d.materialId].name} ${count(d.delivered)}/${count(d.quantity)}${d.bonusUntil>sim.elapsed?` · +${Math.round(d.activeStrength*100)}% ${d.activeKind}`:''}`;
}
