import {migrateFleetCompatibility} from './fleetSaveCompatibility.js';
import {migrateResearchTree} from './researchTreeMigration.js';
import {planets, departmentById} from './data.js';
import {freshPlanet} from './simulation.js';
import {CRAFTING_RECIPE_BY_ID as RECIPES, RAW_MATERIALS} from './craftingRecipes.js';
import {CRAFTING_RESEARCH, RECIPE_RESEARCH, PREVIOUSLY_AUTOMATIC_RECIPES} from './craftingResearch.js';
import {recipeProgressAccessible,recipeLevelReached} from './craftingAccess.js';
import {SAVE_FORMAT, saveFingerprint, sealCosmicSave} from './saveFormat.js';

const clone = value => JSON.parse(JSON.stringify(value));
// Include the rules that can change whether an already-earned item is valid.
// Cash/income balance changes need no conversion and do not reprice inventories.
export const SAVE_CONTENT = saveFingerprint({
    worlds:planets.map(p=>[p.id,p.department]),
    products:Object.fromEntries(Object.entries(departmentById).map(([id,d])=>[id,d.catalog.map(p=>[p.id,p.unlockLevel])])),
    recipes:RECIPES, research:CRAFTING_RESEARCH
});

function accessible(game, id, seen = new Set()) {
    if (seen.has(id)) return false;
    const raw = RAW_MATERIALS[id];
    if (raw) return !!game.planets[raw.planetId]?.owned &&
        (game.planets[raw.planetId].departments[raw.department]?.value>=raw.unlockLevel
        || game.discoveries?.includes(`${raw.department}:${raw.productId}`));
    const recipe = RECIPES[id], state = game.crafting;
    return !!recipe && !!state?.unlocked &&
        recipeProgressAccessible(game,state,recipe,RECIPE_RESEARCH[id],{legacy:state.researchVersion===undefined});
}

function retainAutomaticRecipes(game){
    const state=game?.crafting;
    if(!state||state.recipeUnlockVersion!==undefined)return;
    if(state.researchVersion===1&&Array.isArray(state.researched)&&Array.isArray(state.legacyRecipes)){
        const automatic=new Set(PREVIOUSLY_AUTOMATIC_RECIPES);
        const previouslyAccessible=(id,trail=new Set())=>{
            if(trail.has(id))return false;
            const raw=RAW_MATERIALS[id];if(raw)return !!game.planets[raw.planetId]?.owned&&(game.planets[raw.planetId].departments[raw.department].value>=raw.unlockLevel||game.discoveries?.includes(`${raw.department}:${raw.productId}`));
            const recipe=RECIPES[id];if(!recipe||!game.planets[recipe.planetId??'venus']?.owned)return false;
            const acquired=state.legacyRecipes.includes(id)||state.researched.includes(RECIPE_RESEARCH[id]);
            return (acquired||automatic.has(id)&&recipeLevelReached(game,recipe))&&(state.legacyRecipes.includes(id)||recipe.ingredients.every(i=>previouslyAccessible(i.id,new Set(trail).add(id))));
        };
        if(state.unlocked)for(const id of automatic)if(previouslyAccessible(id)&&!state.legacyRecipes.includes(id))state.legacyRecipes.push(id);
    }
    state.recipeUnlockVersion=1;
}

export function withSaveHeader(save) {
    const {header:previous,...data} = save;
    return {header:{...SAVE_FORMAT, content:SAVE_CONTENT, worlds:planets.map(p=>p.id),
        recipes:Object.keys(RECIPES).filter(id=>accessible(data.state,id))}, ...data};
}

// Ordered envelope migrations. Revision zero is the existing headerless game;
// its historical world/layout migrations still run in save.js before validation.
// Future structural changes add an explicit step here instead of resetting saves.
export const SAVE_MIGRATIONS = [
    {from:0,to:1,apply:save=>{delete save.header;return save;}}
];

export function migrateSaveCompatibility(input) {
    let save = clone(input), revision = save.header?.schemaVersion ?? 0;
    while (revision<SAVE_FORMAT.schemaVersion) {
        const migration = SAVE_MIGRATIONS.find(m=>m.from===revision);
        if (!migration) throw new Error('No safe migration exists for this save. The original is preserved.');
        save = migration.apply(save);
        revision = migration.to;
    }
    const header = save.header, state = save.state;
    retainAutomaticRecipes(state);
    migrateResearchTree(state?.crafting);
    if (header && header.content!==SAVE_CONTENT && state?.worldLayoutVersion===3) {
        if (!Array.isArray(header.worlds) || !Array.isArray(header.recipes))
            throw new Error('The save compatibility manifest is missing. The original is preserved.');
        // Only newly introduced worlds receive defaults. A missing world that
        // the file says already existed is damage, not a reason to reset it.
        for (const planet of planets) if (!header.worlds.includes(planet.id) && state.planets && !Object.hasOwn(state.planets,planet.id))
            state.planets[planet.id]=freshPlanet(planet);
        if (state.crafting?.researchVersion===1 && Array.isArray(state.crafting.legacyRecipes)) {
            for (const id of header.recipes) {
                if (!RECIPES[id]) throw new Error(`Recipe ${id} needs a migration. The original save is preserved.`);
                if (!accessible(state,id) && !state.crafting.legacyRecipes.includes(id)) state.crafting.legacyRecipes.push(id);
            }
        }
    }
    // The validator sees the game data, never a stale checksum after conversion.
    delete save.header;
    return migrateFleetCompatibility(save);
}

export function finishSaveMigration(save, original) {
    const result = withSaveHeader(save);
    return original?.header?.checksum === undefined ? result : sealCosmicSave(result);
}
