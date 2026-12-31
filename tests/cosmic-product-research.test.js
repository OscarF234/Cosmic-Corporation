import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets} from '../src/cosmic/data.js';
import {CRAFTING_RESEARCH as technologies,CRAFTING_RESEARCH_BY_ID as techs,RECIPE_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {CRAFTING_RECIPES} from '../src/cosmic/craftingRecipes.js';
import {researchGroup,visibleResearch,craftingTreeLayout,craftingTreeEdges} from '../src/cosmic/craftingResearchLayout.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';

test('bakery opens after five fruit researches and all industries have ordered recipe chains',()=>{
 const ancestors=(id,seen=new Set())=>{for(const parent of techs[id].requires)if(!seen.has(parent)){seen.add(parent);ancestors(parent,seen);}return seen;};
 const bakery=ancestors('recipe-apple-toast-pack');
 for(const id of ['recipe-pressed-apple-juice','recipe-puree','recipe-compote','recipe-smoothie','recipe-tropical'])assert.ok(bakery.has(id),id);
 assert.deepEqual(technologies.filter(t=>!t.requires.length).map(t=>t.id),['recipe-pressed-apple-juice']);
 for(const p of planets.slice(1)){
  const recipes=technologies.filter(t=>researchGroup(t)===p.department);
  for(let i=1;i<recipes.length;i++)assert.ok(ancestors(recipes[i].id).has(recipes[i-1].id),p.name);
 }
});

test('all 115 research purchases and all recipe unlocks are reachable with real prerequisite checks',()=>{
 const s=new CosmicSimulation();s.money=1e280;
 for(const p of planets){s.planets[p.id].owned=s.planets[p.id].departments[p.department].owned=true;s.planets[p.id].departments[p.department].value=4800;}
 s.workshop.unlock(false);const pending=[...technologies];
 while(pending.length){
  const i=pending.findIndex(t=>t.requires.every(parent=>s.workshop.researchComplete(parent)));assert.ok(i>=0,'Research must be acyclic');
  const t=pending.splice(i,1)[0];
  for(const item of t.materials){assert.ok(s.workshop.accessible(item.id),`${t.id}: ${item.id}`);s.workshop.setPolicy(item.id,'store');addMaterial(s.crafting.inventory,item.id,item.quantity,1);}
  assert.equal(s.workshop.buyResearch(t.id),true,`${t.id}: ${s.workshop.researchOffer(t.id).requirement}`);
 }
 assert.equal(s.workshop.slots,4);for(const recipe of CRAFTING_RECIPES)assert.equal(s.workshop.accessible(recipe.id),true,recipe.id);
 validateCosmicSave(captureCosmicSave(s));
});

test('old paid research survives new prerequisites without awarding its missing parents or changing goods',()=>{
 const a=new CosmicSimulation();a.planets.venus.departments.fruit.value=1000;a.workshop.unlock(false);
 a.crafting.researched=['recipe-puree'];a.crafting.inventory['crafted:strawberry-puree']={quantity:8,value:24};
 const file=captureCosmicSave(a,100000);delete file.state.crafting.researchTreeVersion;delete file.state.crafting.retainedResearch;
 const original=structuredClone(file),b=new CosmicSimulation();restoreCosmicSave(b,file,file.savedAt);
 assert.deepEqual(file,original);assert.deepEqual(b.crafting.researched,['recipe-puree']);assert.deepEqual(b.crafting.retainedResearch,['recipe-puree']);
 assert.equal(b.workshop.recipeUnlocked('crafted:pressed-apple-juice'),false);assert.equal(b.workshop.recipeUnlocked('crafted:strawberry-puree'),true);
 assert.deepEqual(b.crafting.inventory,a.crafting.inventory);assert.equal(b.money,a.money);
 const c=new CosmicSimulation();restoreCosmicSave(c,captureCosmicSave(b,100000),100000);assert.deepEqual(c.capture(),b.capture());
});

test('new saves cannot skip research parents; historical invalid graphs are still rejected',()=>{
 const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=1000;s.workshop.unlock(false);s.money=1e280;
 assert.equal(s.workshop.buyResearch('recipe-tropical'),false);
 const current=captureCosmicSave(s);current.state.crafting.researched=['recipe-tropical'];assert.throws(()=>validateCosmicSave(current));
 const old=captureCosmicSave(s);delete old.state.crafting.researchTreeVersion;delete old.state.crafting.retainedResearch;old.state.crafting.researched=['craft-speed-2'];assert.throws(()=>validateCosmicSave(old));
});

test('every focused product tree contains its real parents and places every edge below its source',()=>{
 for(const group of new Set(technologies.map(researchGroup))){
  const ids=visibleResearch(group),layout=craftingTreeLayout(ids);
  assert.equal(new Set(Object.values(layout).map(p=>`${p.row}:${p.column}`)).size,Object.keys(layout).length);
  for(const id of ids)for(const parent of techs[id].requires)assert.ok(ids.has(parent));
  for(const edge of craftingTreeEdges(technologies.filter(t=>ids.has(t.id))))assert.ok(layout[edge.from].row<layout[edge.to].row);
 }
 assert.ok(RECIPE_RESEARCH['crafted:apple-toast-pack']);
});
