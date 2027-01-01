import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {CRAFTING_RECIPES,CRAFTING_RECIPE_BY_ID as recipes} from '../src/cosmic/craftingRecipes.js';
import {CRAFTING_RESEARCH_BY_ID as technologies} from '../src/cosmic/craftingResearch.js';
import {CRAFTING} from '../src/cosmic/craftingConfig.js';
import {materialBandsForPlanet} from '../src/cosmic/planetMaterialCosts.js';
import {addMaterial,inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';

const apple='product:fruit:apple',juice='crafted:pressed-apple-juice';
function fixture(){
    const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=1000;s.money=1e100;
    s.workshop.unlock(false);assert.equal(s.workshop.buyResearch('recipe-pressed-apple-juice'),true);
    s.workshop.toggleAllAutosell(false);s.network.park(s.logistics.ships[0].id);return s;
}

test('recipe inputs now consume meaningful quantities while outputs, IDs and ingredient order remain stable',()=>{
    assert.equal(recipes[juice].ingredients[0].quantity,12);assert.equal(recipes[juice].output,8);
    for(const r of CRAFTING_RECIPES){
        assert.deepEqual(r.ingredients.map(i=>i.id),r.legacyIngredients.map(i=>i.id));
        r.ingredients.forEach((i,index)=>assert.ok(Number.isSafeInteger(i.quantity)&&i.quantity>r.legacyIngredients[index].quantity));
        if(r.ingredients.every(i=>i.id.startsWith('product:')))assert.ok(r.ingredients.reduce((n,i)=>n+i.quantity,0)>=r.output);
    }
});

test('planetary and research costs increase once, including generated industry research',()=>{
    assert.equal(CRAFTING.bands[0].materials[0].quantity,9);
    assert.equal(CRAFTING.bands[1].materials[0].quantity,6);
    assert.equal(materialBandsForPlanet('aurora')[0].materials[0].quantity,9);
    assert.equal(materialBandsForPlanet('aurora')[1].materials[0].quantity,6);
    assert.equal(technologies['recipe-puree'].materials[0].quantity,32);
    assert.equal(technologies['recipe-berry-breakfast-box'].materials.find(i=>i.id==='crafted:apple-toast-pack').quantity,4,'Generated research is doubled from its former fee, not from repriced crafting inputs');
    const s=fixture();s.planets.venus.departments.fruit.value=CRAFTING.unlockLevel;
    const moneyOnly=new CosmicSimulation({materialUpgrades:false});moneyOnly.restore(s.capture());
    assert.equal(s.quote('venus','fruit','level').cost,moneyOnly.quote('venus','fruit','level').cost);
    addMaterial(s.crafting.inventory,apple,8,80);let q=s.quote('venus','fruit','level');s.money=q.cost;
    const before=s.capture();assert.equal(s.buyUpgrade('venus','fruit','level'),false);assert.deepEqual(s.capture(),before);
    addMaterial(s.crafting.inventory,apple,1,10);assert.equal(s.buyUpgrade('venus','fruit','level'),true);
    assert.equal(held(s.crafting.inventory,apple),0);assert.equal(s.money,0);
});

for(const refunds of [true,false])test(`pre-rebalance running jobs retain paid inputs and refunds (${refunds?'refund lots':'oldest format'})`,()=>{
    const s=fixture();addMaterial(s.crafting.inventory,apple,36,99);s.workshop.enqueue(juice,3);
    const file=captureCosmicSave(s,100000),job=file.state.crafting.queue[0];
    delete job.recipeSnapshot;
    if(refunds)job.refunds=[{id:apple,quantity:12,value:99}];else delete job.refunds;
    validateCosmicSave(file);const copy=new CosmicSimulation();restoreCosmicSave(copy,file,file.savedAt);
    assert.equal(copy.crafting.queue[0].recipeSnapshot.ingredients[0].quantity,4);
    copy.advance(8);assert.equal(held(copy.crafting.inventory,juice),8);
    assert.equal(copy.workshop.cancel(copy.crafting.queue[0].id),true);
    assert.deepEqual(copy.crafting.inventory[apple],{quantity:8,value:66});assert.equal(copy.crafting.inventory[juice].value,33);
    copy.workshop.enqueue(juice);assert.equal(copy.crafting.queue[0].status,'waiting','The next job uses the higher current price');
    addMaterial(copy.crafting.inventory,apple,4,33);copy.advance(9);
    assert.equal(held(copy.crafting.inventory,juice),16);assert.equal(held(copy.crafting.inventory,apple),0);
    validateCosmicSave(captureCosmicSave(copy));
});

test('new material spending and partially completed jobs match online and offline simulation',()=>{
    const a=fixture();addMaterial(a.crafting.inventory,apple,36,99);a.workshop.enqueue(juice,3);a.advance(9.25);
    const file=captureCosmicSave(a,100000),b=new CosmicSimulation();a.advance(20.5);restoreCosmicSave(b,file,120500);
    assert.deepEqual(b.capture(),a.capture());assert.equal(held(b.crafting.inventory,juice),24);assert.equal(b.crafting.inventory[juice].value,99);
    const bad=structuredClone(file);delete bad.state.crafting.queue[0].recipeSnapshot;bad.state.crafting.queue[0].refunds[0].quantity=Infinity;
    assert.throws(()=>validateCosmicSave(bad));
});
