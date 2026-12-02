import {planetById} from './data.js';
import {CRAFTING as C} from './craftingConfig.js';

export function recipeLevelReached(game,recipe,{legacy=false}={}){
    const world=recipe.planetId??C.planet,planet=planetById[world],state=game.planets[world];
    return !!planet&&!!state?.owned&&state.departments[planet.department].value>=(legacy?(recipe.legacyLevel??recipe.level):recipe.level);
}

// Ingredient accessibility is checked recursively by the caller. Share the
// progression/research gates between live play and save validation.
export function recipeProgressAccessible(game,state,recipe,tech,{legacy=false}={}){
    const acquired=state.legacyRecipes?.includes(recipe.id)||!!tech&&state.researched?.includes(tech);
    return !!game.planets[recipe.planetId??C.planet]?.owned
        &&(legacy||!tech||acquired)&&(recipeLevelReached(game,recipe,{legacy})||acquired);
}
