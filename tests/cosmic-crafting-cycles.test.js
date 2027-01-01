import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {CRAFTING_RECIPE_BY_ID as recipes} from '../src/cosmic/craftingRecipes.js';
import {CRAFTING as C} from '../src/cosmic/craftingConfig.js';
import {addMaterial,inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';

const apple='product:fruit:apple',juice='crafted:pressed-apple-juice',puree='crafted:strawberry-puree';
const juiceInput=recipes[juice].ingredients[0].quantity,pureeInput=recipes[puree].ingredients[0].quantity;
function fixture(){
 const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=1000;s.workshop.unlock(false);
 s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe).map(t=>t.id);
 s.workshop.toggleAllAutosell(false);return s;
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(1e-10,Math.abs(b)*1e-12),`${a} != ${b}`);

test('bulk orders deliver one batch every recipe cycle and conserve value',()=>{
 const s=fixture();addMaterial(s.crafting.inventory,apple,juiceInput*3,99);s.workshop.enqueue(juice,3);
 const job=s.crafting.queue[0];s.advance(7);assert.equal(held(s.crafting.inventory,juice),0);
 s.advance(1);assert.equal(held(s.crafting.inventory,juice),8);assert.equal(job.batches,2);
 assert.equal(job.startedAt,8);assert.equal(job.endsAt,24);assert.equal(job.value,66);
 assert.deepEqual(job.refunds,[{id:apple,quantity:juiceInput*2,value:66}]);validateCosmicSave(captureCosmicSave(s));
 s.advance(8);assert.equal(held(s.crafting.inventory,juice),16);assert.equal(job.batches,1);
 s.advance(8);assert.equal(held(s.crafting.inventory,juice),24);assert.equal(s.crafting.inventory[juice].value,99);
 assert.equal(s.crafting.crafted,24);assert.equal(s.crafting.queue.length,0);
 s.advance(1);assert.equal(held(s.crafting.inventory,juice),24);
});

test('partial cancellation refunds only unfinished inputs and keeps completed output',()=>{
 const s=fixture(),recipe=recipes['crafted:berry-compote-pilot'];
 for(const [index,i]of recipe.ingredients.entries())addMaterial(s.crafting.inventory,i.id,i.quantity*3,(index+1)*13);
 s.workshop.enqueue(recipe.id,3);s.advance(s.workshop.seconds(recipe.id));
 const job=s.crafting.queue[0];assert.equal(job.batches,2);validateCosmicSave(captureCosmicSave(s));
 assert.equal(s.workshop.cancel(job.id),true);assert.equal(held(s.crafting.inventory,recipe.id),recipe.output);
 for(const [index,i]of recipe.ingredients.entries()){
  assert.equal(held(s.crafting.inventory,i.id),i.quantity*2);near(s.crafting.inventory[i.id].value,(index+1)*13*2/3);
 }
 near([recipe.id,...recipe.ingredients.map(i=>i.id)].reduce((n,id)=>n+s.crafting.inventory[id].value,0),39);
 assert.equal(s.workshop.cancel(job.id),false);validateCosmicSave(captureCosmicSave(s));
});

test('partially completed orders save and finish identically during live and offline play',()=>{
 const a=fixture();a.crafting.researched.push('craft-station-2');
 addMaterial(a.crafting.inventory,apple,juiceInput*10,123);addMaterial(a.crafting.inventory,'product:fruit:strawberry',pureeInput*10,177);
 a.workshop.enqueue(juice,10);a.workshop.enqueue(puree,10);a.advance(17.25);
 assert.equal(held(a.crafting.inventory,juice),16);assert.equal(held(a.crafting.inventory,puree),8);
 const file=captureCosmicSave(a,100000),b=new CosmicSimulation();validateCosmicSave(file);
 a.advance(45.5);restoreCosmicSave(b,file,145500);assert.deepEqual(b.capture(),a.capture());
 const next=captureCosmicSave(b,145500),c=new CosmicSimulation();restoreCosmicSave(c,next,145500);
 assert.deepEqual(c.capture(),b.capture());a.advance(100);c.advance(100);assert.deepEqual(c.capture(),a.capture());
 assert.equal(held(c.crafting.inventory,juice),80);assert.equal(held(c.crafting.inventory,puree),80);
 near(c.crafting.inventory[juice].value,123);near(c.crafting.inventory[puree].value,177);
});

test('outputs can supply another station and autosell pays only completed batches',()=>{
 const s=fixture();s.crafting.researched.push('craft-station-2');addMaterial(s.crafting.inventory,apple,juiceInput*3,120);
 const smoothie=recipes['crafted:orchard-smoothie'];
 addMaterial(s.crafting.inventory,'product:fruit:banana',smoothie.ingredients.find(i=>i.id==='product:fruit:banana').quantity,20);s.workshop.enqueue(smoothie.id);s.workshop.enqueue(juice,3);
 s.advance(8);assert.equal(s.crafting.queue.find(j=>j.recipe==='crafted:orchard-smoothie').status,'running');
 assert.equal(held(s.crafting.inventory,juice),8-smoothie.ingredients.find(i=>i.id===juice).quantity);s.advance(s.workshop.seconds('crafted:orchard-smoothie'));assert.equal(held(s.crafting.inventory,'crafted:orchard-smoothie'),8);
 const selling=fixture();addMaterial(selling.crafting.inventory,apple,juiceInput*3,120);selling.workshop.setPolicy(juice,'sell');selling.workshop.enqueue(juice,3);
 const cash=selling.money;selling.advance(7);assert.equal(selling.money,cash);
 selling.advance(1);assert.equal(selling.money,cash+40);assert.equal(held(selling.crafting.inventory,juice),0);
 selling.advance(8);assert.equal(selling.money,cash+80);selling.advance(8);assert.equal(selling.money,cash+120);
});

test('full output storage pauses completion without losing or duplicating a batch',()=>{
 const s=fixture();addMaterial(s.crafting.inventory,apple,juiceInput*2,80);s.workshop.enqueue(juice,2);
 addMaterial(s.crafting.inventory,juice,C.maximumInventory,0);s.advance(8);
 assert.equal(s.crafting.queue[0].batches,2);assert.equal(s.crafting.crafted,0);
 s.workshop.sell(juice,C.maximumInventory);s.advance(1);
 assert.equal(held(s.crafting.inventory,juice),8);assert.equal(s.crafting.queue[0].batches,1);
 s.advance(7);assert.equal(held(s.crafting.inventory,juice),16);assert.equal(s.crafting.crafted,16);
});

test('older bulk saves without refund lots release cycles and refund their remaining value safely',()=>{
 const s=fixture();addMaterial(s.crafting.inventory,apple,juiceInput*3,99);s.workshop.enqueue(juice,3);
 const file=captureCosmicSave(s,100000);delete file.state.crafting.queue[0].refunds;
 validateCosmicSave(file);const copy=new CosmicSimulation();restoreCosmicSave(copy,file,108000);
 assert.equal(held(copy.crafting.inventory,juice),8);assert.equal(copy.crafting.queue[0].batches,2);
 assert.equal(copy.workshop.cancel(copy.crafting.queue[0].id),true);
 assert.deepEqual(copy.crafting.inventory[apple],{quantity:juiceInput*2,value:66});assert.equal(copy.crafting.inventory[juice].value,33);
 validateCosmicSave(captureCosmicSave(copy));
});
