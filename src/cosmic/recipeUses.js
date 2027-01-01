import {planets} from './data.js';
import {materialBandsForPlanet} from './planetMaterialCosts.js';
import {CRAFTING_RECIPES} from './craftingRecipes.js';
import {SUPPLIES} from './interplanetaryConfig.js';

// Read from the actual upgrade contracts, rather than maintaining a second
// hand-written list that can drift away from gameplay.
export const RECIPE_UPGRADE_USES=Object.fromEntries(CRAFTING_RECIPES.map(recipe=>[recipe.id,
    planets.flatMap(planet=>materialBandsForPlanet(planet.id)
        .filter(band=>band.materials.some(i=>i.id===recipe.id))
        .map(band=>({planetId:planet.id,planetName:planet.name,from:band.from,to:band.to})))
]));
export function recipeUseLabel(id){
    const uses=RECIPE_UPGRADE_USES[id]??[];
    if(uses.length){const first=uses[0];return `${first.planetName} upgrades · Lv ${first.from.toLocaleString('en-US')}+`;}
    if(Object.values(SUPPLIES).includes(id))return 'Ships & planetary supplies';
    return CRAFTING_RECIPES.find(recipe=>recipe.id===id)?.purpose??'';
}
