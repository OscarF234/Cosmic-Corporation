import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets,planetById} from '../src/cosmic/data.js';
import {CRAFTING as C} from '../src/cosmic/craftingConfig.js';
import {CRAFTING_RECIPES,CRAFTING_RECIPE_BY_ID as recipes,CRAFTING_RECIPE_DEPTH as depth,RAW_MATERIALS,MATERIALS} from '../src/cosmic/craftingRecipes.js';
import {INDUSTRY_RECIPES,INDUSTRY_RECIPES_BY_PLANET} from '../src/cosmic/industryCrafting.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {materialBandsForPlanet} from '../src/cosmic/planetMaterialCosts.js';
import {addMaterial,inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {ownWorld} from './helpers/cosmic-fixtures.js';

function setup(world='aurora',level=600){
 const s=new CosmicSimulation();
 for(const p of planets){if(p.order>planetById[world].order)break;ownWorld(s,p.id);s.planets[p.id].departments[p.department].value=p.id===world?level:4800;}
 s.workshop.unlock(false);s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe).map(t=>t.id);s.money=1e280;return s;
}
function stock(s,id,quantity){assert.equal(s.workshop.setPolicy(id,'store'),true,id);assert.equal(addMaterial(s.crafting.inventory,id,quantity,quantity*2),true);}

test('every later planet has three valid cross-industry recipes, without future-planet dependencies or cycles',()=>{
 assert.equal(CRAFTING_RECIPES.length,97);assert.equal(INDUSTRY_RECIPES.length,87);assert.equal(new Set(CRAFTING_RECIPES.map(r=>r.id)).size,97);
 function ancestors(id,trail=new Set()){
  assert.ok(!trail.has(id),`Cycle at ${id}`);const r=recipes[id];if(!r)return;
  assert.ok(r.ingredients.length>=1&&r.ingredients.length<=4);assert.ok(r.output>0&&r.seconds>=5);
  for(const ingredient of r.ingredients){
   assert.ok(MATERIALS[ingredient.id],ingredient.id);assert.ok(Number.isSafeInteger(ingredient.quantity)&&ingredient.quantity>0);
   const input=MATERIALS[ingredient.id],source=planetById[input.planetId??C.planet],destination=planetById[r.planetId??C.planet];
   assert.ok(source.order<=destination.order,`${r.id} requires future planet ${source.name}`);
   if(source.id===destination.id)assert.ok((input.unlockLevel??input.level)<=r.level);
   ancestors(ingredient.id,new Set(trail).add(id));
  }
 }
 for(const p of planets.filter(p=>p.order>0)){
  const local=INDUSTRY_RECIPES_BY_PLANET[p.id];assert.equal(local.length,3);
  assert.deepEqual(local.map(r=>r.level),[500,1000,1750]);local.forEach(r=>ancestors(r.id));
  const ancestorsOf=new Set();const walk=id=>{if(ancestorsOf.has(id)||!recipes[id])return;ancestorsOf.add(id);recipes[id].ingredients.forEach(i=>walk(i.id));};
  materialBandsForPlanet(p.id).at(-1).materials.forEach(i=>walk(i.id));
  for(const r of local)assert.ok(ancestorsOf.has(r.id),`${r.id} must remain useful late`);
 }
 assert.ok(INDUSTRY_RECIPES.filter(r=>r.ingredients.some(i=>(MATERIALS[i.id].planetId??C.planet)!==r.planetId)).length>60);
});

test('recipe unlocks use local levels, earlier discoveries and research, not Verdara level alone',()=>{
 const s=setup('aurora',499),[basic,intermediate,advanced]=INDUSTRY_RECIPES_BY_PLANET.aurora;
 assert.equal(s.workshop.accessible(basic.id),false);s.planets.aurora.departments.bakery.value=500;
 assert.equal(s.workshop.accessible(basic.id),true);assert.equal(s.workshop.accessible(intermediate.id),false);
 s.planets.aurora.departments.bakery.value=1000;assert.equal(s.workshop.accessible(intermediate.id),true);assert.equal(s.workshop.accessible(advanced.id),false);
 s.crafting.researched=[];assert.equal(s.workshop.accessible(intermediate.id),false);assert.equal(s.workshop.accessible(basic.id),true);
 s.crafting.researched=['recipe-puree'];assert.equal(s.workshop.accessible(intermediate.id),true);
 assert.equal(s.workshop.accessible(INDUSTRY_RECIPES_BY_PLANET.cinder[0].id),false);
 const invalid=captureCosmicSave(s);invalid.state.crafting.inventory[advanced.id]={quantity:8,value:0};assert.throws(()=>validateCosmicSave(invalid));
});

test('every new recipe can actually craft and supply its planet upgrade bands',()=>{
 const s=setup('oddity',4800);
 for(const r of INDUSTRY_RECIPES){
  assert.equal(s.workshop.accessible(r.id),true,r.id);
  for(const i of r.ingredients)stock(s,i.id,i.quantity);
  const previous=held(s.crafting.inventory,r.id);assert.equal(s.workshop.enqueue(r.id),true);
  assert.equal(s.crafting.queue.at(-1).status,'running');s.advance(r.seconds,{emitEvents:false});
  assert.equal(held(s.crafting.inventory,r.id),previous+r.output,r.id);assert.equal(s.crafting.queue.length,0);
 }
 for(const p of planets.filter(p=>p.order>0))for(const band of materialBandsForPlanet(p.id)){
  s.planets[p.id].departments[p.department].value=band.from-1;
  const quote=s.quote(p.id,p.department,'level');
  for(const requirement of quote.requirements)assert.equal(requirement.accessible,true,`${p.name}: ${requirement.id}`);
  for(const i of quote.materials)if(recipes[i.id])assert.ok(recipes[i.id].level<band.from);
 }
 validateCosmicSave(captureCosmicSave(s));
});

test('cross-planet raw ingredients must arrive at Earth; crafted upgrades spend cash and inventory exactly once',()=>{
 const s=setup();s.money=0;const r=INDUSTRY_RECIPES_BY_PLANET.aurora[0];
 for(const i of r.ingredients){const raw=RAW_MATERIALS[i.id];s.workshop.selectProduct(raw.planetId,i.id);s.workshop.setPolicy(i.id,'store');}
 s.advance(3);for(const i of r.ingredients)assert.equal(held(s.crafting.inventory,i.id),0);
 assert.equal(s.workshop.enqueue(r.id,3),true);assert.equal(s.crafting.queue[0].status,'waiting');
 s.advance(600);assert.equal(held(s.crafting.inventory,r.id),24);assert.equal(s.crafting.queue.length,0);
 const q=s.quote('aurora','bakery','level',10);assert.deepEqual(q.materials,[{id:r.id,quantity:20}]);
 s.money=q.cost;const before=s.capture();s.crafting.inventory[r.id].quantity=19;
 const short=s.capture();assert.equal(s.buyUpgrade('aurora','bakery','level',10),false);assert.deepEqual(s.capture(),short);
 s.crafting.inventory[r.id].quantity=24;assert.equal(s.buyUpgrade('aurora','bakery','level',10),true);
 assert.equal(s.money,0);assert.equal(held(s.crafting.inventory,r.id),4);assert.equal(s.planets.aurora.departments.bakery.value,610);assert.ok(before.money>0);
});

test('multi-planet crafts preserve active job inputs, cancellation refunds, and exact online/offline progress',()=>{
 const a=setup('glacia',2100),r=INDUSTRY_RECIPES_BY_PLANET.glacia[2];
 for(const i of r.ingredients)stock(a,i.id,i.quantity*3);
 assert.equal(a.workshop.enqueue(r.id,3),true);a.advance(r.seconds+3.25);
 assert.equal(held(a.crafting.inventory,r.id),8);const file=captureCosmicSave(a,100000);validateCosmicSave(file);
 const b=new CosmicSimulation();a.advance(75.5);restoreCosmicSave(b,file,175500);assert.deepEqual(a.capture(),b.capture());assert.equal(held(b.crafting.inventory,r.id),24);
 const c=new CosmicSimulation();restoreCosmicSave(c,file,100000);assert.equal(c.workshop.cancel(c.crafting.queue[0].id),true);
 for(const i of r.ingredients)assert.equal(held(c.crafting.inventory,i.id),i.quantity*2);
 assert.equal(held(c.crafting.inventory,r.id),8);validateCosmicSave(captureCosmicSave(c));
 const checkpoint=captureCosmicSave(b,175500),d=new CosmicSimulation();restoreCosmicSave(d,checkpoint,175500);assert.deepEqual(d.capture(),b.capture());
});

test('automatic prerequisites finish a chain larger than the queue, even when targets are selected assembly-first',()=>{
 const s=setup('oddity',4800),root='crafted:anomaly-research-exhibit',chain=new Set(),raw=new Set();
 function visit(id){if(RAW_MATERIALS[id]){raw.add(id);return;}if(chain.has(id))return;chain.add(id);recipes[id].ingredients.forEach(i=>visit(i.id));}
 visit(root);assert.ok(chain.size>C.maxQueue);
 // Deliberately fill the queue with assemblies, then add their ingredients on
 // later ticks. Existing manual jobs and running jobs must be kept intact.
 for(const id of [...chain].sort((a,b)=>depth[b]-depth[a])){assert.equal(s.workshop.setTarget(id,8),true);s.advance(1,{emitEvents:false});}
 for(const id of raw)stock(s,id,1000);
 for(let second=0;second<1800&&held(s.crafting.inventory,root)<8;second++)s.advance(1,{emitEvents:false});
 assert.ok(held(s.crafting.inventory,root)>=8,'Prerequisite jobs must not be blocked by waiting assemblies');
 assert.ok(s.crafting.queue.length<=C.maxQueue);validateCosmicSave(captureCosmicSave(s));
});
