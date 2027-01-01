import {departments,homePlanetByDepartment} from './data.js';
import {INDUSTRY_RECIPES} from './industryCrafting.js';
import {LOGISTICS_RECIPES} from './logisticsRecipes.js';
import {craftIngredientQuantity} from './ingredientBalance.js';
import {verdaraCraftingLevel} from './craftingConfig.js';
export const rawId=(department,id)=>`product:${department}:${id}`;
export const RAW_MATERIALS=Object.fromEntries(departments.flatMap(d=>d.catalog.map(p=>{
    const id=rawId(d.type,p.id);return [id,{...p,id,productId:p.id,department:d.type,planetId:homePlanetByDepartment[d.type].id,kind:'raw'}];
})));
const raw=(id,quantity)=>({id:rawId('fruit',id),quantity});
const made=(id,quantity)=>({id:`crafted:${id}`,quantity});
// Retain the original durations only to validate jobs already running in old saves.
const cycleSeconds={'pressed-apple-juice':8,'strawberry-puree':12,'berry-compote-pilot':15,'orchard-smoothie':15,'tropical-juice':18,'fruit-preserve':20,'mixed-fruit-juice':25,'rainbow-smoothie':30,'glazed-fruit-mix':30,'corporate-fruit-crate':45};
const legacyLevels={'pressed-apple-juice': 500, 'strawberry-puree': 600, 'berry-compote-pilot': 650, 'orchard-smoothie': 700, 'tropical-juice': 750, 'fruit-preserve': 800, 'mixed-fruit-juice': 825, 'rainbow-smoothie': 850, 'glazed-fruit-mix': 875, 'corporate-fruit-crate': 900};
const recipe=(id,name,level,seconds,ingredients,purpose)=>({legacyLevel:legacyLevels[id],id:`crafted:${id}`,name,level:verdaraCraftingLevel(level),seconds:cycleSeconds[id]??Math.min(300,seconds),legacySeconds:seconds,output:8,ingredients,purpose,kind:'crafted'});
export const CRAFTING_RECIPES=[
    recipe('pressed-apple-juice','Pressed Apple Juice',500,20,[raw('apple',4)],'An upgrade staple used directly through later stages and in smoothies and mixed juices.'),
    recipe('strawberry-puree','Strawberry Puree',750,25,[raw('strawberry',4)],'Supports long upgrade stages, compotes, preserves and later smoothies.'),
    recipe('berry-compote-pilot','Blueberry Compote',1000,30,[made('strawberry-puree',2),raw('blueberry',2)],'A recurring upgrade material, also needed for Rainbow Smoothies.'),
    recipe('orchard-smoothie','Orchard Smoothie',1250,30,[made('pressed-apple-juice',2),raw('banana',2)],'Supports upgrades and remains part of the Rainbow Smoothie production chain.'),
    recipe('tropical-juice','Tropical Juice',1500,30,[raw('pineapple',2),raw('mango',2)],'Supplies Mixed Fruit Juice and Rainbow Smoothies throughout the later game.'),
    recipe('fruit-preserve','Strawberry Cherry Preserve',1750,40,[made('strawberry-puree',2),raw('cherry',1)],'Supplies Glazed Fruit Mix and returns as a direct late-game upgrade material.'),
    recipe('mixed-fruit-juice','Mixed Fruit Juice',2000,40,[made('pressed-apple-juice',2),made('tropical-juice',2)],'A recurring upgrade material and a key ingredient in Corporate Fruit Crates.'),
    recipe('rainbow-smoothie','Rainbow Smoothie',2500,50,[made('orchard-smoothie',2),made('berry-compote-pilot',2),made('tropical-juice',1)],'Supports advanced upgrades and Corporate Fruit Crates.'),
    recipe('glazed-fruit-mix','Glazed Fruit Mix',2250,45,[made('fruit-preserve',2),raw('peach',2)],'Supports advanced upgrades and remains useful in every Corporate Fruit Crate.'),
    recipe('corporate-fruit-crate','Corporate Fruit Crate',3000,60,[made('mixed-fruit-juice',2),made('rainbow-smoothie',2),made('glazed-fruit-mix',2),raw('apple',4)],'A long-term upgrade material that brings older fruit crafts together.'),
    ...INDUSTRY_RECIPES, ...LOGISTICS_RECIPES
];
for(const r of CRAFTING_RECIPES){
    r.legacyIngredients??=r.ingredients.map(i=>({...i}));
    r.ingredients=r.legacyIngredients.map(i=>({...i,quantity:craftIngredientQuantity(i,r.output)}));
}
export const CRAFTING_RECIPE_BY_ID=Object.fromEntries(CRAFTING_RECIPES.map(r=>[r.id,r]));
export const MATERIALS={...RAW_MATERIALS,...CRAFTING_RECIPE_BY_ID};
for(const r of CRAFTING_RECIPES)for(const i of r.ingredients)if(!MATERIALS[i.id])throw Error(`Unknown material ${i.id}`);
const depth=(id,trail=new Set())=>{
    if(trail.has(id))throw Error(`Crafting recipe cycle: ${id}`);
    const r=CRAFTING_RECIPE_BY_ID[id];return !r?0:1+Math.max(...r.ingredients.map(i=>depth(i.id,new Set(trail).add(id))));
};
export const CRAFTING_RECIPE_DEPTH=Object.fromEntries(CRAFTING_RECIPES.map(r=>[r.id,depth(r.id)]));
