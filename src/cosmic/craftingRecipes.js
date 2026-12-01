import {departments,homePlanetByDepartment} from './data.js';
export const rawId=(department,id)=>`product:${department}:${id}`;
export const RAW_MATERIALS=Object.fromEntries(departments.flatMap(d=>d.catalog.map(p=>{
    const id=rawId(d.type,p.id);return [id,{...p,id,productId:p.id,department:d.type,planetId:homePlanetByDepartment[d.type].id,kind:'raw'}];
})));
const raw=(id,quantity)=>({id:rawId('fruit',id),quantity});
const made=(id,quantity)=>({id:`crafted:${id}`,quantity});
// Retain the original durations only to validate jobs already running in old saves.
const cycleSeconds={'pressed-apple-juice':8,'strawberry-puree':12,'berry-compote-pilot':15,'orchard-smoothie':15,'tropical-juice':18,'fruit-preserve':20,'mixed-fruit-juice':25,'rainbow-smoothie':30,'glazed-fruit-mix':30,'corporate-fruit-crate':45};
const recipe=(id,name,level,seconds,ingredients,purpose)=>({id:`crafted:${id}`,name,level,seconds:cycleSeconds[id]??Math.min(300,seconds),legacySeconds:seconds,output:8,ingredients,purpose,kind:'crafted'});
export const CRAFTING_RECIPES=[
    recipe('pressed-apple-juice','Pressed Apple Juice',500,20,[raw('apple',4)],'Required for Product Levels 601-675 and remains useful in smoothies and fruit blends.'),
    recipe('strawberry-puree','Strawberry Puree',600,25,[raw('strawberry',4)],'Required for Product Levels 676-750 and supplies preserves and berry compote.'),
    recipe('berry-compote-pilot','Blueberry Compote',650,30,[made('strawberry-puree',2),raw('blueberry',2)],'Required for Product Levels 751-825; save some for Rainbow Smoothies.'),
    recipe('orchard-smoothie','Orchard Smoothie',700,30,[made('pressed-apple-juice',2),raw('banana',2)],'Required for Product Levels 826-900 and supplies the final corporate fruit blend.'),
    recipe('tropical-juice','Tropical Juice',750,30,[raw('pineapple',2),raw('mango',2)],'A reusable ingredient in mixed juices and Rainbow Smoothies.'),
    recipe('fruit-preserve','Strawberry Cherry Preserve',800,40,[made('strawberry-puree',2),raw('cherry',1)],'Adds a fruit glaze to late pilot upgrade materials.'),
    recipe('mixed-fruit-juice','Mixed Fruit Juice',825,40,[made('pressed-apple-juice',2),made('tropical-juice',2)],'Required for Product Levels 901-950 and later fills Corporate Fruit Crates.'),
    recipe('rainbow-smoothie','Rainbow Smoothie',850,50,[made('orchard-smoothie',2),made('berry-compote-pilot',2),made('tropical-juice',1)],'Combines earlier materials for the final crate recipe.'),
    recipe('glazed-fruit-mix','Glazed Fruit Mix',875,45,[made('fruit-preserve',2),raw('peach',2)],'Required for Product Levels 951-975 and supplies the final crate.'),
    recipe('corporate-fruit-crate','Corporate Fruit Crate',900,60,[made('mixed-fruit-juice',2),made('rainbow-smoothie',2),made('glazed-fruit-mix',2),raw('apple',4)],'Required for Product Levels 976-1000; the final milestone of this crafting pilot.')
];
export const CRAFTING_RECIPE_BY_ID=Object.fromEntries(CRAFTING_RECIPES.map(r=>[r.id,r]));
export const MATERIALS={...RAW_MATERIALS,...CRAFTING_RECIPE_BY_ID};
for(const r of CRAFTING_RECIPES)for(const i of r.ingredients)if(!MATERIALS[i.id])throw Error(`Unknown material ${i.id}`);
