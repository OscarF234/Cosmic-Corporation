import {planets} from './data.js';
import {MATERIALS,RAW_MATERIALS,CRAFTING_RECIPE_BY_ID as RECIPES} from './craftingRecipes.js';
import {recipeProgressAccessible} from './craftingAccess.js';
import {RECIPE_RESEARCH} from './craftingResearch.js';
import {RETAIL} from './retailConfig.js';
export const retailUnlocked=game=>!!game.crafting?.unlocked&&!!game.planets[planets[RETAIL.unlockPlanetOrder].id]?.owned;
export function retailMaterialKnown(game,id,seen=new Set()){
 if(!game.crafting?.unlocked||!Object.hasOwn(MATERIALS,id)||seen.has(id))return false;
 const raw=RAW_MATERIALS[id];
 if(raw)return !!game.planets[raw.planetId]?.owned&&(game.planets[raw.planetId].departments[raw.department].value>=raw.unlockLevel||game.discoveries.includes(`${raw.department}:${raw.productId}`));
 const r=RECIPES[id];return recipeProgressAccessible(game,game.crafting,r,RECIPE_RESEARCH[id])&&(game.crafting.legacyRecipes?.includes(id)||r.ingredients.every(i=>retailMaterialKnown(game,i.id,new Set(seen).add(id))));
}
export const retailSlotMatches=(slot,id)=>Object.hasOwn(MATERIALS,id)&&MATERIALS[id].kind===slot.kind
 &&(slot.department===undefined||RAW_MATERIALS[id]?.department===slot.department)&&(slot.departments===undefined||slot.departments.includes(RAW_MATERIALS[id]?.department))&&(slot.ids===undefined||slot.ids.includes(id));
// Book value carries the actual wholesale value of consumed ingredients. Only
// the final recipe's original work per output unit earns this effort allowance.
// It never reprices inventory, compounds recursively, or affects other sales.
export const retailEffortFactor=id=>RECIPES[id]?1+RECIPES[id].seconds/RECIPES[id].output/RETAIL.craftEffortSecondsPerUnit:1;
export function retailBasketValue(inventory,needs,multiplier){
 let basis=0,appraised=0;
 for(const i of needs){const lot=inventory[i.id];if(!lot||lot.quantity<i.quantity)return null;const value=lot.value*(i.quantity/lot.quantity);basis+=value;appraised+=value*retailEffortFactor(i.id);}
 const revenue=appraised*multiplier;return {basis,appraised,revenue,premium:Math.max(0,revenue-basis)};
}
