import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets} from '../src/cosmic/data.js';
import {CRAFTING as C} from '../src/cosmic/craftingConfig.js';
import {CRAFTING_RECIPES,CRAFTING_RECIPE_BY_ID as recipes} from '../src/cosmic/craftingRecipes.js';
import {CRAFTING_RESEARCH,RECIPE_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {ownWorld} from './helpers/cosmic-fixtures.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
const apple='product:fruit:apple',berry='product:fruit:strawberry',juice='crafted:pressed-apple-juice';
const setup=level=>{const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=level;s.workshop.unlock(false);s.crafting.researched=['recipe-pressed-apple-juice'];return s;};

test('split production unlocks independently at each planet level 2000; single selection stays available',()=>{
 const s=setup(1999);ownWorld(s,'aurora');assert.equal(s.workshop.canSplit('venus'),false);
 assert.equal(s.workshop.selectProduct('venus',apple),true);
 for(const allocation of [{[apple]:20},{[apple]:50,[berry]:50}]){
  const before=s.capture();assert.equal(s.workshop.setAllocations('venus',allocation),false);assert.deepEqual(s.capture(),before);
 }
 s.planets.venus.departments.fruit.value=2000;assert.equal(s.workshop.canSplit('venus'),true);assert.equal(s.workshop.setAllocations('venus',{[apple]:20,[berry]:30}),true);
 assert.equal(s.workshop.canSplit('aurora'),false);assert.equal(s.workshop.setAllocations('venus',{[apple]:101}),false);
});

test('old split plans are retained in saves but produce only their primary product below 2000',()=>{
 const s=setup(1000);s.crafting.allocations.venus={[apple]:40,[berry]:60};s.crafting.profiles.venus={[apple]:40,[berry]:60};
 const file=captureCosmicSave(s,1000),copy=new CosmicSimulation();restoreCosmicSave(copy,file,1000);
 assert.deepEqual(copy.workshop.allocation('venus'),{[berry]:100});assert.deepEqual(copy.crafting.allocations.venus,s.crafting.allocations.venus);
 copy.planets.venus.departments.fruit.value=2000;assert.equal(copy.workshop.allocation('venus')[apple],40);assert.equal(copy.workshop.allocation('venus')[berry],60);
});

test('material stages change more frequently while every older craft supports late progression',()=>{
 assert.equal(C.bands[0].from,251);assert.equal(C.bands.at(-1).to,10000);
 for(let i=0;i<C.bands.length;i++){
  const band=C.bands[i];assert.ok(band.to-band.from+1>=100);if(i)assert.equal(band.from,C.bands[i-1].to+1);
  for(const material of band.materials)if(recipes[material.id])assert.ok(recipes[material.id].level<band.from);
 }
 const late=new Set();function ancestors(id){if(late.has(id)||!recipes[id])return;late.add(id);recipes[id].ingredients.forEach(i=>ancestors(i.id));}
 C.bands.at(-1).materials.forEach(i=>ancestors(i.id));assert.deepEqual(late,new Set(CRAFTING_RECIPES.filter(r=>!r.planetId).map(r=>r.id)));
 assert.ok(C.bands.filter(b=>b.materials.some(i=>i.id===juice)).length>=4);
 const milestones=new Set(CRAFTING_RESEARCH.map(t=>t.level));assert.ok(Math.max(...milestones)>=3250);assert.equal(Object.keys(RECIPE_RESEARCH).length,CRAFTING_RECIPES.length);
});

test('every research material and prerequisite is obtainable before its unlock; learned recipes stay usable',()=>{
 for(const t of CRAFTING_RESEARCH){
  for(const id of t.requires){assert.ok(CRAFTING_RESEARCH.find(p=>p.id===id));assert.notEqual(id,t.id);}
  for(const i of t.materials){assert.ok(recipes[i.id]);assert.notEqual(i.id,t.recipe);}
 }
 const old=setup(650);old.crafting.researched=['recipe-puree'];addMaterial(old.crafting.inventory,'crafted:strawberry-puree',8,16);
 const file=captureCosmicSave(old,1000);delete file.state.crafting.researchTreeVersion;delete file.state.crafting.retainedResearch;validateCosmicSave(file);const copy=new CosmicSimulation();restoreCosmicSave(copy,file,1000);
 assert.equal(copy.workshop.accessible('crafted:strawberry-puree'),true);assert.equal(copy.workshop.enqueue('crafted:strawberry-puree'),true);
 const fresh=setup(499);assert.equal(fresh.workshop.researchOffer('recipe-puree').canBuy,false);assert.equal(fresh.workshop.researchOffer('recipe-puree').requirement,'Verdara level 500');assert.ok(fresh.workshop.researchOffer('recipe-puree').requirements.some(i=>i.missing));
});

test('automatic stock targets cannot fill the queue with duplicate waiting jobs and block ingredient crafts',()=>{
 const s=setup(4800);s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe).map(t=>t.id);
 for(const r of CRAFTING_RECIPES)s.workshop.setTarget(r.id,1000);
 s.advance(100);assert.ok(s.crafting.queue.length<=CRAFTING_RECIPES.length);
 for(const r of CRAFTING_RECIPES)assert.ok(s.crafting.queue.filter(j=>j.recipe===r.id&&j.status==='waiting').length<=1);
 const manualId=s.crafting.nextJob;s.workshop.enqueue(juice,1);s.workshop.setTarget(juice,0);
 assert.ok(s.crafting.queue.some(j=>j.id===manualId));assert.equal(s.crafting.queue.some(j=>j.recipe===juice&&j.automatic&&j.status==='waiting'),false);
 validateCosmicSave(captureCosmicSave(s));
});


test('recipe research arrives regularly and each new upgrade material has advance preparation time',()=>{
 const ordered=CRAFTING_RECIPES.filter(r=>!r.planetId).sort((a,b)=>a.level-b.level);
 assert.equal(ordered[0].level,C.unlockLevel);assert.equal(ordered.at(-1).level,2750);
 for(let i=1;i<ordered.length;i++){
  const r=ordered[i],tech=CRAFTING_RESEARCH.find(t=>t.recipe===r.id);
  assert.equal(tech.level,r.level);assert.ok(r.level-ordered[i-1].level<=500);
  const first=C.bands.find(b=>b.materials.some(m=>m.id===r.id));if(first)assert.ok(first.from-r.level>=50,r.id);
 }
 for(const tech of CRAFTING_RESEARCH){
  const s=setup(tech.level);for(const p of planets.slice(1)){ownWorld(s,p.id);const d=Object.values(s.planets[p.id].departments)[0];d.value=Math.max(tech.level,500);}
  s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.id!==tech.id).map(t=>t.id);
  for(const i of tech.materials)assert.equal(s.workshop.accessible(i.id),true,`${tech.id}: ${i.id}`);
  if(tech.recipe){s.crafting.researched.push(tech.id);assert.equal(s.workshop.accessible(tech.recipe),true,tech.recipe);}
 }
});
