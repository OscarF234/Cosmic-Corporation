import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {CRAFTING_RECIPES} from '../src/cosmic/craftingRecipes.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {addMaterial,inventoryAmount} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
const apple='product:fruit:apple',juice='crafted:pressed-apple-juice';
const juiceInput=CRAFTING_RECIPES.find(r=>r.id===juice).ingredients[0].quantity;
function fixture(){
    const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=1000;s.workshop.unlock(false);
    s.crafting.researched=CRAFTING_RESEARCH.filter(r=>r.recipe).map(r=>r.id);
    s.workshop.toggleAllAutosell(false);return s;
}

test('cancelling a running craft returns its exact input lots once and never creates output',()=>{
    const s=fixture(),recipe=CRAFTING_RECIPES.find(r=>r.ingredients.length>1);
    recipe.ingredients.forEach((i,index)=>addMaterial(s.crafting.inventory,i.id,i.quantity*3,(index+1)*13));
    const inventory=structuredClone(s.crafting.inventory),money=s.money;
    assert.equal(s.workshop.enqueue(recipe.id,3),true);const job=s.crafting.queue[0];
    assert.equal(job.status,'running');assert.deepEqual(s.crafting.inventory,{});
    s.advance(1);assert.equal(s.workshop.cancel(job.id),true);assert.deepEqual(s.crafting.inventory,inventory);
    assert.equal(s.workshop.cancel(job.id),false);s.advance(1000);
    assert.equal(inventoryAmount(s.crafting.inventory,recipe.id),0);assert.equal(s.crafting.crafted,0);assert.equal(s.money,money);
});

test('waiting cancellation consumes nothing, stops its repeat target, and leaves other jobs alone',()=>{
    const s=fixture();s.workshop.setTarget(juice,100);s.advance(1);
    const job=s.crafting.queue[0];assert.equal(job.status,'waiting');const inventory=structuredClone(s.crafting.inventory);
    assert.equal(s.workshop.cancel(job.id),true);assert.deepEqual(s.crafting.inventory,inventory);
    assert.equal(s.crafting.targets[juice],undefined);s.advance(30);assert.equal(s.crafting.queue.length,0);
    addMaterial(s.crafting.inventory,apple,juiceInput*2,80);s.workshop.enqueue(juice,1);s.workshop.enqueue(juice,1);
    const first=s.crafting.queue[0].id,second=s.crafting.queue[1].id;
    assert.equal(s.workshop.cancel(first),true);assert.equal(s.crafting.queue.length,1);
    assert.equal(s.crafting.queue[0].id,second);assert.equal(s.crafting.queue[0].status,'running');
    assert.equal(inventoryAmount(s.crafting.inventory,apple),juiceInput);
});

test('running cancellation and original book values survive saving and offline progress',()=>{
    const s=fixture();addMaterial(s.crafting.inventory,apple,juiceInput*10,123);s.workshop.enqueue(juice,10);
    const file=captureCosmicSave(s,1000);validateCosmicSave(file);const copy=new CosmicSimulation();restoreCosmicSave(copy,file,2000);
    assert.equal(copy.workshop.cancel(copy.crafting.queue[0].id),true);
    assert.deepEqual(copy.crafting.inventory[apple],{quantity:juiceInput*10,value:123});validateCosmicSave(captureCosmicSave(copy));
    const legacy=structuredClone(file);delete legacy.state.crafting.queue[0].refunds;
    validateCosmicSave(legacy);const old=new CosmicSimulation();restoreCosmicSave(old,legacy,2000);
    assert.equal(old.workshop.cancel(old.crafting.queue[0].id),true);assert.deepEqual(old.crafting.inventory[apple],{quantity:juiceInput*10,value:123});
    const completed=new CosmicSimulation();restoreCosmicSave(completed,file,200000);
    assert.equal(completed.workshop.cancel(file.state.crafting.queue[0].id),false);
    assert.equal(inventoryAmount(completed.crafting.inventory,juice),80);
});

test('refunds are atomic when inventory is full and invalid refund save data is rejected',()=>{
    const s=fixture(),recipe=CRAFTING_RECIPES.find(r=>r.ingredients.length>1);
    for(const i of recipe.ingredients)addMaterial(s.crafting.inventory,i.id,i.quantity,10);
    s.workshop.enqueue(recipe.id,1);const job=s.crafting.queue[0];
    const file=captureCosmicSave(s);for(const mutate of [j=>j.refunds[0].quantity++,j=>j.refunds[0].value++,j=>j.refunds[0].id=juice,j=>j.refunds.pop()]){
        const bad=structuredClone(file);mutate(bad.state.crafting.queue[0]);assert.throws(()=>validateCosmicSave(bad));
    }
    addMaterial(s.crafting.inventory,recipe.ingredients.at(-1).id,1e30,0);const before=s.capture();
    assert.equal(s.workshop.cancel(job.id),false);assert.deepEqual(s.capture(),before);
});
