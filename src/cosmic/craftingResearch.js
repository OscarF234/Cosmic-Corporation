import {LOGISTICS_RESEARCH} from './logisticsRecipes.js';
import {researchInvestment} from './researchBalance.js';
import {CRAFTING_RECIPES} from './craftingRecipes.js';
import {planetById} from './data.js';
import {CRAFTING,verdaraCraftingLevel} from './craftingConfig.js';
import {RESEARCH_BRANCHES,RESEARCH_PREREQUISITES,RESEARCH_PACING} from './researchProgression.js';
import {researchIngredientQuantity} from './ingredientBalance.js';
import {recipeResearchSeconds} from './progressionPressure.js';

// Workshop research is independent of the existing space/corporate technologies.
// Costs are fixed, data-driven investments; materials are consumed on purchase.
export const CRAFTING_TIMING = {minimumSeconds: 5, maximumSeconds: 300};
const item = (id, quantity) => ({id: `crafted:${id}`, quantity});
const tech = (id, name, branch, level, requires, materials, benefit, description) => ({
    id, name, branch, level:verdaraCraftingLevel(level), requires, materials, ...benefit,
    cost: researchInvestment({world: 0, level, levels: 6}), description
});

export const CRAFTING_RESEARCH = [
    ...LOGISTICS_RESEARCH,
    tech('recipe-puree', 'Fruit Pureeing', 'Recipes', 750, [], [item('pressed-apple-juice', 16)],
        {recipe: 'crafted:strawberry-puree'}, 'Unlock Strawberry Puree.'),
    tech('recipe-compote', 'Berry Reduction', 'Recipes', 1000, ['recipe-puree'], [item('strawberry-puree', 16)],
        {recipe: 'crafted:berry-compote-pilot'}, 'Unlock Blueberry Compote.'),
    tech('recipe-smoothie', 'Orchard Blending', 'Recipes', 1250, [], [item('pressed-apple-juice', 32)],
        {recipe: 'crafted:orchard-smoothie'}, 'Unlock Orchard Smoothie.'),
    tech('recipe-tropical', 'Tropical Extraction', 'Recipes', 1500, [], [],
        {recipe: 'crafted:tropical-juice'}, 'Unlock Tropical Juice.'),
    tech('recipe-preserve', 'Fruit Preservation', 'Recipes', 1750, ['recipe-puree'], [item('strawberry-puree', 24)],
        {recipe: 'crafted:fruit-preserve'}, 'Unlock Strawberry Cherry Preserve.'),
    tech('recipe-mixed-juice', 'Mixed Juice Processing', 'Recipes', 2000, ['recipe-tropical'], [item('tropical-juice', 24)],
        {recipe: 'crafted:mixed-fruit-juice'}, 'Unlock Mixed Fruit Juice.'),
    tech('recipe-rainbow', 'Rainbow Formulation', 'Recipes', 2500, ['recipe-smoothie', 'recipe-compote', 'recipe-tropical'], [item('berry-compote-pilot', 16)],
        {recipe: 'crafted:rainbow-smoothie'}, 'Unlock Rainbow Smoothie.'),
    tech('recipe-glaze', 'Fruit Glazing', 'Recipes', 2250, ['recipe-preserve'], [item('fruit-preserve', 24)],
        {recipe: 'crafted:glazed-fruit-mix'}, 'Unlock Glazed Fruit Mix.'),
    tech('recipe-crate', 'Corporate Fruit Packaging', 'Recipes', 3000, ['recipe-mixed-juice', 'recipe-rainbow', 'recipe-glaze'],
        [item('mixed-fruit-juice', 24), item('rainbow-smoothie', 16), item('glazed-fruit-mix', 16)],
        {recipe: 'crafted:corporate-fruit-crate'}, 'Unlock Corporate Fruit Crates.'),
    tech('craft-speed-1', 'Quick-Cycle Tools', 'Speed', 650, [], [],
        {speed: 1.25}, 'Craft every recipe 25% faster. Applies to new jobs.'),
    tech('craft-speed-2', 'Parallel Processing Tools', 'Speed', 1800, ['craft-speed-1', 'recipe-puree'], [item('strawberry-puree', 24)],
        {speed: 1.35}, 'Craft every recipe another 35% faster. Applies to new jobs.'),
    tech('craft-speed-3', 'Precision Batch Control', 'Speed', 3200, ['craft-speed-2', 'recipe-mixed-juice'], [item('mixed-fruit-juice', 32)],
        {speed: 1.35}, 'Craft every recipe another 35% faster. Applies to new jobs.'),
    tech('craft-station-2', 'Second Crafting Station', 'Stations', 1150, [], [item('pressed-apple-juice', 24)],
        {stations: 1}, 'Run two crafting jobs at the same time.'),
    tech('craft-station-3', 'Third Crafting Station', 'Stations', 2100, ['craft-station-2', 'recipe-smoothie'], [item('orchard-smoothie', 24)],
        {stations: 1}, 'Run three crafting jobs at the same time.'),
    tech('craft-station-4', 'Fourth Crafting Station', 'Stations', 3500, ['craft-station-3', 'recipe-glaze'], [item('glazed-fruit-mix', 32)],
        {stations: 1}, 'Run four crafting jobs at the same time.')
];

// Give the formerly automatic recipes explicit, stable research entries.
// Ingredient recipe prerequisites form the same acyclic graph as crafting.
const existingRecipes=new Map(CRAFTING_RESEARCH.filter(t=>t.recipe).map(t=>[t.recipe,t.id]));
const missingRecipes=CRAFTING_RECIPES.filter(recipe=>!existingRecipes.has(recipe.id));
export const PREVIOUSLY_AUTOMATIC_RECIPES=missingRecipes.map(recipe=>recipe.id);
const researchId=id=>existingRecipes.get(id)??`recipe-${id.slice('crafted:'.length)}`;
export const ADDED_RECIPE_RESEARCH=missingRecipes.map(recipe=>{
    const planet=planetById[recipe.planetId??CRAFTING.planet];
    const siblings=missingRecipes.filter(r=>(r.planetId??CRAFTING.planet)===planet.id);
    const crafted=(recipe.legacyIngredients??recipe.ingredients).filter(item=>item.id.startsWith('crafted:'));
    return {id:researchId(recipe.id),name:planet.order===0?'Juice Pressing':`${planet.title} recipe ${siblings.indexOf(recipe)+1}`,
        branch:planet.order===0?'Recipes':planet.title,level:recipe.level,recipe:recipe.id,
        requires:[...new Set(crafted.map(item=>researchId(item.id)))],
        materials:crafted.map(item=>({...item,quantity:Math.min(8,item.quantity)})),
        cost:researchInvestment({world:planet.order,level:recipe.level,levels:3}),
        description:`Unlock ${recipe.name}.`};
});
CRAFTING_RESEARCH.push(...ADDED_RECIPE_RESEARCH);
// Keep the old purchase graph for validating and retaining already-paid research.
export const PREVIOUS_RESEARCH_REQUIREMENTS=Object.fromEntries(CRAFTING_RESEARCH.map(t=>[t.id,[...t.requires]]));
const allResearchRecipes=new Map(CRAFTING_RESEARCH.filter(t=>t.recipe).map(t=>[t.recipe,t.id]));
const recipeById=new Map(CRAFTING_RECIPES.map(r=>[r.id,r]));
const industryChains=new Map();
for(const tech of ADDED_RECIPE_RESEARCH){
    const r=recipeById.get(tech.recipe);if(!r.planetId)continue;
    const department=planetById[r.planetId].department;
    if(!industryChains.has(department))industryChains.set(department,[]);
    industryChains.get(department).push(tech);
}
for(const branch of RESEARCH_BRANCHES){
    let anchor=branch.anchor;
    for(const department of branch.departments){
        const chain=industryChains.get(department)??[];
        chain.forEach((tech,index)=>tech.requires=[...new Set([...tech.requires,index?chain[index-1].id:anchor])]);
        if(chain.length)anchor=chain[0].id;
    }
}
// Price new research at its intended source-world stage. legacyLevel exists
// only for old-save access; it must not make future recipes bargain purchases.
for(const tech of CRAFTING_RESEARCH){
    const recipe=recipeById.get(tech.recipe);
    tech.investmentLevel=tech.level;
    const world=planetById[recipe?.planetId??CRAFTING.planet].order;
    tech.cost=researchInvestment({world,level:tech.investmentLevel,levels:recipe?.planetId?3:6,
        seconds:recipeResearchSeconds(tech.investmentLevel)});
}
for(const tech of CRAFTING_RESEARCH){
    const ingredients=recipeById.get(tech.recipe)?.ingredients??[];
    tech.requires=[...new Set([...tech.requires,...(RESEARCH_PREREQUISITES[tech.id]??[]),
        ...ingredients.filter(i=>allResearchRecipes.has(i.id)).map(i=>allResearchRecipes.get(i.id))])];
    tech.cost=Math.ceil(tech.cost*RESEARCH_PACING.costFactor);
    tech.legacyMaterials??=tech.materials.map(i=>({...i}));
    tech.materials=tech.legacyMaterials.map(i=>({...i,quantity:researchIngredientQuantity(i)}));
}
// Composite research follows its real component technologies. Do not advertise
// an investment as cheaper/earlier than the component required to reach it.
const priced=new Set(),pricing=new Set(),pricedById=new Map(CRAFTING_RESEARCH.map(t=>[t.id,t]));
function alignResearchPrice(tech){
    if(priced.has(tech.id))return;
    if(pricing.has(tech.id))throw Error(`Research cycle at ${tech.id}`);
    pricing.add(tech.id);
    for(const id of tech.requires){
        const parent=pricedById.get(id);
        if(!parent)throw Error(`Unknown research prerequisite ${id}`);
        alignResearchPrice(parent);
        if(parent.cost>tech.cost)tech.cost=Math.ceil(parent.cost*RESEARCH_PACING.prerequisiteCostFactor);
    }
    pricing.delete(tech.id);priced.add(tech.id);
}
CRAFTING_RESEARCH.forEach(alignResearchPrice);
export const CRAFTING_RESEARCH_BY_ID = Object.fromEntries(CRAFTING_RESEARCH.map(tech => [tech.id, tech]));
export const RECIPE_RESEARCH = Object.fromEntries(CRAFTING_RESEARCH.filter(tech => tech.recipe).map(tech => [tech.recipe, tech.id]));

export function craftingBonuses(researched = []) {
    return researched.reduce((bonus, id) => {
        const tech = CRAFTING_RESEARCH_BY_ID[id];
        return {speed: bonus.speed * (tech?.speed ?? 1), stations: bonus.stations + (tech?.stations ?? 0)};
    }, {speed: 1, stations: 1});
}

export function craftingSeconds(recipe, researched = []) {
    const seconds = Math.min(CRAFTING_TIMING.maximumSeconds, recipe.seconds*(recipe.seconds>=15?RESEARCH_PACING.craftDurationFactor:1));
    return Math.max(CRAFTING_TIMING.minimumSeconds, Math.ceil(seconds / craftingBonuses(researched).speed));
}
