import {upgradeIngredientQuantity} from './ingredientBalance.js';
// Verdara introduces crafting earlier; other industries retain their local
// stages. Legacy levels remain available for validating old paid work.
export const verdaraCraftingLevel=level=>level-250;
// Cash formulas and crafting times stay unchanged.
// Recipes unlock before their first required band, allowing advance stockpiling.
const bands=[
    {from:501,to:600,materials:[{id:'product:fruit:apple',quantity:3}]},
    {from:601,to:800,materials:[{id:'crafted:pressed-apple-juice',quantity:2}]},
    {from:801,to:1050,materials:[{id:'crafted:strawberry-puree',quantity:2},{id:'crafted:pressed-apple-juice',quantity:1}]},
    {from:1051,to:1300,materials:[{id:'crafted:berry-compote-pilot',quantity:2},{id:'crafted:pressed-apple-juice',quantity:1}]},
    {from:1301,to:1550,materials:[{id:'crafted:orchard-smoothie',quantity:2},{id:'crafted:strawberry-puree',quantity:1}]},
    {from:1551,to:1800,materials:[{id:'crafted:tropical-juice',quantity:2},{id:'crafted:pressed-apple-juice',quantity:1}]},
    {from:1801,to:2050,materials:[{id:'crafted:fruit-preserve',quantity:2},{id:'crafted:berry-compote-pilot',quantity:1}]},
    {from:2051,to:2300,materials:[{id:'crafted:mixed-fruit-juice',quantity:2},{id:'crafted:pressed-apple-juice',quantity:1}]},
    {from:2301,to:2550,materials:[{id:'crafted:glazed-fruit-mix',quantity:2},{id:'crafted:strawberry-puree',quantity:1}]},
    {from:2551,to:2800,materials:[{id:'crafted:rainbow-smoothie',quantity:2},{id:'crafted:orchard-smoothie',quantity:1}]},
    {from:2801,to:3100,materials:[{id:'crafted:rainbow-smoothie',quantity:2},{id:'crafted:mixed-fruit-juice',quantity:1},{id:'crafted:berry-compote-pilot',quantity:1}]},
    {from:3101,to:3400,materials:[{id:'crafted:corporate-fruit-crate',quantity:2},{id:'crafted:pressed-apple-juice',quantity:1},{id:'crafted:berry-compote-pilot',quantity:1}]},
    {from:3401,to:3800,materials:[{id:'crafted:corporate-fruit-crate',quantity:2},{id:'crafted:glazed-fruit-mix',quantity:1}]},
    {from:3801,to:4200,materials:[{id:'crafted:corporate-fruit-crate',quantity:3},{id:'crafted:mixed-fruit-juice',quantity:2},{id:'crafted:fruit-preserve',quantity:2}]},
    {from:4201,to:4800,materials:[{id:'crafted:corporate-fruit-crate',quantity:3},{id:'crafted:rainbow-smoothie',quantity:2},{id:'crafted:glazed-fruit-mix',quantity:2}]},
    {from:4801,to:10000,materials:[{id:'crafted:corporate-fruit-crate',quantity:3},{id:'crafted:mixed-fruit-juice',quantity:2},{id:'crafted:fruit-preserve',quantity:2}]},
 ];
// Local industries revisit older products on the same cadence as Verdara.
const localMaterials=[
    [{index:0,quantity:3}],
    [{index:1,quantity:3}],
    [{index:2,quantity:2},{index:0,quantity:1}],
    [{index:0,quantity:2},{index:3,quantity:2}],
    [{index:1,quantity:2},{index:4,quantity:2}],
    [{index:2,quantity:2},{index:5,quantity:2}],
    [{index:0,quantity:2},{index:4,quantity:2}],
    [{index:1,quantity:2},{index:3,quantity:2}],
    [{index:2,quantity:2},{index:6,quantity:2}],
    [{index:0,quantity:2},{index:5,quantity:2}],
    [{index:1,quantity:2},{index:4,quantity:2},{index:6,quantity:1}],
    [{index:0,quantity:2},{index:2,quantity:2},{index:7,quantity:1}],
    [{index:1,quantity:2},{index:5,quantity:2},{index:3,quantity:1}],
    [{index:0,quantity:3},{index:2,quantity:2},{index:4,quantity:2}],
    [{index:1,quantity:3},{index:6,quantity:2},{index:7,quantity:2}],
    [{index:0,quantity:3},{index:2,quantity:2},{index:4,quantity:2}],
 ];
export const CRAFTING={version:1,splitProductionLevel:2000,unlockLevel:250,planet:'venus',department:'fruit',
    maximumInventory:1e30,maximumValue:1e290,maxQueue:20,maxBatch:1000,repeatBatchLimit:2,
    bands:bands.map(b=>({...b,from:verdaraCraftingLevel(b.from),to:b.to===10000?b.to:verdaraCraftingLevel(b.to),legacyMaterials:b.materials,materials:b.materials.map(i=>({...i,quantity:upgradeIngredientQuantity(i)}))})),
    otherPlanetBands:bands.map(({from,to},index)=>({from,to,products:localMaterials[index]}))
};
