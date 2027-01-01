import {planetById} from './data.js';
import {CRAFTING as C} from './craftingConfig.js';

export function researchStage(game,tech,recipe){
    const planet=planetById[recipe?.planetId??C.planet],required=tech.level;
    const current=game.planets[planet.id]?.departments[planet.department]?.value??0;
    return {planet,required,current,reached:!!game.planets[planet.id]?.owned&&current>=required};
}

export function recipeLevelReached(game,recipe,{legacy=false}={}){
    const world=recipe.planetId??C.planet,planet=planetById[world],state=game.planets[world];
    return !!planet&&!!state?.owned&&state.departments[planet.department].value>=(legacy?(recipe.legacyLevel??recipe.level):recipe.level);
}

// Ingredient accessibility is checked recursively by the caller. Share the
// progression/research gates between live play and save validation.
export function recipeProgressAccessible(game,state,recipe,tech,{legacy=false}={}){
    const acquired=state.legacyRecipes?.includes(recipe.id)||!!tech&&state.researched?.includes(tech);
    return !!game.planets[recipe.planetId??C.planet]?.owned
        &&(acquired||legacy&&recipeLevelReached(game,recipe,{legacy:true}));
}
