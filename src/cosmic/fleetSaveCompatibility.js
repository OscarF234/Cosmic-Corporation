import {planetById} from './data.js';

// The first fleet build saved legacyPermit without its route origin. Infer only
// this known historical field, after the original envelope has been checked.
// Do not recreate ships or reconcile conflicting cargo/compatibility views.
export function migrateFleetCompatibility(save) {
    const state=save.state;
    if(state?.logistics?.version!==1||!Array.isArray(state.logistics.ships))return save;
    for(const ship of state.logistics.ships){
        if(ship.legacyPermit===true&&ship.legacySource===undefined&&ship.mode==='export'
            &&ship.destination==='earth'&&ship.source===ship.planetId&&planetById[ship.source]){
            ship.legacySource=ship.source;
            for(const view of state.planets?.[ship.source]?.ships??[])
                if(view.id===ship.id&&view.legacySource===undefined)view.legacySource=ship.source;
        }
    }
    return save;
}
