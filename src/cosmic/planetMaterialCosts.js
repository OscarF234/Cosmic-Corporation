import {planetById,departmentById} from './data.js';
import {CRAFTING as C} from './craftingConfig.js';

// Resolve once, keeping the same bands for simulation, quotes and their UI.
const bandsByPlanet=new Map();
export function materialBandsForPlanet(world){
    if(world===C.planet)return C.bands;
    const planet=planetById[world];
    if(!planet)return [];
    if(!bandsByPlanet.has(world)){
        const catalog=departmentById[planet.department].catalog;
        bandsByPlanet.set(world,C.otherPlanetBands.map(({from,to,products})=>({from,to,
            materials:products.map(({index,quantity})=>({
                id:`product:${planet.department}:${catalog[index].id}`,quantity
            }))
        })));
    }
    return bandsByPlanet.get(world);
}
