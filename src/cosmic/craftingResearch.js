import {researchInvestment} from './researchBalance.js';

// Workshop research is independent of the existing space/corporate technologies.
// Costs are fixed, data-driven investments; materials are consumed on purchase.
export const CRAFTING_TIMING = {minimumSeconds: 5, maximumSeconds: 300};
const item = (id, quantity) => ({id: `crafted:${id}`, quantity});
const tech = (id, name, branch, level, requires, materials, benefit, description) => ({
    id, name, branch, level, requires, materials, ...benefit,
    cost: researchInvestment({world: 0, level, levels: 6}), description
});

export const CRAFTING_RESEARCH = [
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
export const CRAFTING_RESEARCH_BY_ID = Object.fromEntries(CRAFTING_RESEARCH.map(tech => [tech.id, tech]));
export const RECIPE_RESEARCH = Object.fromEntries(CRAFTING_RESEARCH.filter(tech => tech.recipe).map(tech => [tech.recipe, tech.id]));

export function craftingBonuses(researched = []) {
    return researched.reduce((bonus, id) => {
        const tech = CRAFTING_RESEARCH_BY_ID[id];
        return {speed: bonus.speed * (tech?.speed ?? 1), stations: bonus.stations + (tech?.stations ?? 0)};
    }, {speed: 1, stations: 1});
}

export function craftingSeconds(recipe, researched = []) {
    const seconds = Math.min(CRAFTING_TIMING.maximumSeconds, recipe.seconds);
    return Math.max(CRAFTING_TIMING.minimumSeconds, Math.ceil(seconds / craftingBonuses(researched).speed));
}
