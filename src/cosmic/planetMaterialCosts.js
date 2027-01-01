import {planetById,departmentById} from './data.js';
import {CRAFTING as C} from './craftingConfig.js';
import {INDUSTRY_RECIPES_BY_PLANET,INDUSTRY_UPGRADE_MATERIALS} from './industryCrafting.js';
import {upgradeIngredientQuantity} from './ingredientBalance.js';

// Resolve once, keeping the same bands for simulation, quotes and their UI.
const bandsByPlanet=new Map();
export function materialBandsForPlanet(world){
    if(world===C.planet)return C.bands;
    const planet=planetById[world];
    if(!planet)return [];
    if(!bandsByPlanet.has(world)){
        const catalog=departmentById[planet.department].catalog;
        const recipes=INDUSTRY_RECIPES_BY_PLANET[world];
        bandsByPlanet.set(world,C.otherPlanetBands.map(({from,to,products},index)=>({from,to,
            materials:(recipes&&INDUSTRY_UPGRADE_MATERIALS[index]
                ?INDUSTRY_UPGRADE_MATERIALS[index].map(({tier,raw,quantity})=>({
                    id:tier===undefined?`product:${planet.department}:${catalog[raw].id}`:recipes[tier].id,quantity
                }))
                :products.map(({index,quantity})=>({id:`product:${planet.department}:${catalog[index].id}`,quantity}))).map(i=>({...i,quantity:upgradeIngredientQuantity(i)}))
        })));
    }
    return bandsByPlanet.get(world);
}
