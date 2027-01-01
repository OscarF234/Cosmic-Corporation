import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {CRAFTING_RECIPES} from '../src/cosmic/craftingRecipes.js';
import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID,RECIPE_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';

const juice='crafted:pressed-apple-juice',toast='crafted:apple-toast-pack';
const juiceInput=CRAFTING_RECIPES.find(r=>r.id===juice).ingredients[0].quantity;
function setup(){const s=new CosmicSimulation();s.money=1e280;s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);return s;}

test('all 108 recipes have unique research entries and levels alone unlock none',()=>{
 const s=setup();s.planets.venus.departments.fruit.value=10000;
 assert.equal(new Set(CRAFTING_RESEARCH.filter(t=>t.recipe).map(t=>t.recipe)).size,CRAFTING_RECIPES.length);
 for(const recipe of CRAFTING_RECIPES){assert.ok(RECIPE_RESEARCH[recipe.id]);assert.equal(s.workshop.recipeUnlocked(recipe.id),false);assert.equal(s.workshop.accessible(recipe.id),false);}
});

test('recipe research requires its source planet stage even with unlimited cash and materials',()=>{
 const s=setup();assert.equal(s.workshop.buyResearch('recipe-tropical'),false,'Fruit research still requires the starting workshop recipe');
 assert.ok(s.workshop.buyResearch(RECIPE_RESEARCH[juice]));assert.equal(s.workshop.accessible(juice),true);
 function buy(id){const t=CRAFTING_RESEARCH_BY_ID[id];for(const parent of t.requires)if(!s.workshop.researchComplete(parent))buy(parent);for(const i of t.materials){s.workshop.setPolicy(i.id,'store');addMaterial(s.crafting.inventory,i.id,i.quantity,1);}assert.ok(s.workshop.buyResearch(id),id);}
 assert.equal(s.workshop.buyResearch('recipe-tropical'),false);assert.match(s.workshop.researchOffer('recipe-tropical').requirement,/1250/);
 s.planets.venus.departments.fruit.value=1250;
 buy('recipe-tropical');assert.equal(s.workshop.accessible('crafted:tropical-juice'),true);
 assert.equal(s.workshop.buyResearch(RECIPE_RESEARCH[toast]),false);
 s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;
 assert.equal(s.workshop.buyResearch(RECIPE_RESEARCH[toast]),false);assert.match(s.workshop.researchOffer(RECIPE_RESEARCH[toast]).requirement,/Hearthwyn level 500/);
 s.planets.aurora.departments.bakery.value=500;
 assert.ok(s.workshop.buyResearch(RECIPE_RESEARCH[toast]));assert.equal(s.workshop.accessible(toast),true);
 assert.equal(s.workshop.canConsume([{id:'product:bakery:white-bread',quantity:4}],'crafting'),false);
 validateCosmicSave(captureCosmicSave(s));
});

test('old headerless saves retain automatic recipe knowledge and paid jobs, then stop unlocking recipes by levels',()=>{
 const s=setup();s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;
 s.crafting.legacyRecipes=[juice];s.workshop.setPolicy('product:fruit:apple','store');addMaterial(s.crafting.inventory,'product:fruit:apple',juiceInput*2,16);
 assert.ok(s.workshop.enqueue(juice,2));s.advance(3);
 const file=captureCosmicSave(s,100000);delete file.header;delete file.state.crafting.recipeUnlockVersion;file.state.crafting.legacyRecipes=[];
 const original=structuredClone(file),copy=new CosmicSimulation();restoreCosmicSave(copy,file,100000);
 assert.deepEqual(file,original);assert.equal(copy.money,s.money);assert.deepEqual(copy.crafting.queue,s.crafting.queue);
 assert.ok(copy.crafting.legacyRecipes.includes(juice));assert.equal(copy.workshop.accessible(toast),false);
 copy.planets.aurora.departments.bakery.value=500;assert.equal(copy.workshop.accessible(toast),false);
 copy.advance(13);assert.equal(copy.crafting.inventory[juice].quantity,16);
 const saved=captureCosmicSave(copy,113000),again=new CosmicSimulation();restoreCosmicSave(again,saved,113000);assert.deepEqual(again.capture(),copy.capture());
});

test('researched recipe knowledge and active work survive live/offline progression identically',()=>{
 const s=setup();s.workshop.buyResearch(RECIPE_RESEARCH[juice]);s.workshop.setPolicy('product:fruit:apple','store');
 addMaterial(s.crafting.inventory,'product:fruit:apple',juiceInput*3,24);s.workshop.enqueue(juice,3);s.advance(2.25);
 const file=captureCosmicSave(s,100000),copy=new CosmicSimulation();s.advance(30);restoreCosmicSave(copy,file,130000);
 assert.deepEqual(copy.capture(),s.capture());assert.equal(copy.crafting.inventory[juice].quantity,24);
});
