import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {departmentById,planets,research} from '../src/cosmic/data.js';
import {CRAFTING_RECIPES,CRAFTING_RECIPE_BY_ID} from '../src/cosmic/craftingRecipes.js';
import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID,craftingSeconds} from '../src/cosmic/craftingResearch.js';
import {addMaterial,inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,validateCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';
import {ownWorld} from './helpers/cosmic-fixtures.js';

const apple='product:fruit:apple',juice='crafted:pressed-apple-juice',puree='crafted:strawberry-puree';
const juiceInput=CRAFTING_RECIPE_BY_ID[juice].ingredients[0].quantity,pureeInput=CRAFTING_RECIPE_BY_ID[puree].ingredients[0].quantity;
function setup(level=500){
    const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=level;
    for(const p of departmentById.fruit.catalog)if(p.unlockLevel<=level)s.remember('fruit',p.id);
    s.workshop.unlock(false);s.money=1e280;s.workshop.buyResearch('recipe-pressed-apple-juice');return s;
}
function stock(s,id,quantity){assert.equal(s.workshop.setPolicy(id,'store'),true);assert.equal(addMaterial(s.crafting.inventory,id,quantity,quantity*2),true);}
function purchase(s,id){const offer=s.workshop.researchOffer(id);for(const i of offer.materials)stock(s,i.id,i.quantity);assert.equal(s.workshop.buyResearch(id),true,id);}

test('juice takes eight seconds; new recipes require research and charge both costs atomically',()=>{
    const s=setup(1000);assert.equal(s.workshop.seconds(juice),8);assert.equal(s.workshop.accessible(juice),true);
    assert.equal(s.workshop.accessible(puree),false);assert.equal(s.workshop.enqueue(puree),false);
    const offer=s.workshop.researchOffer('recipe-puree'),before=s.capture();
    assert.equal(s.workshop.buyResearch('recipe-puree'),false);assert.deepEqual(s.capture(),before);
    stock(s,juice,offer.materials[0].quantity);s.money=offer.cost-1;const insufficient=s.capture();
    assert.equal(s.workshop.buyResearch('recipe-puree'),false);assert.deepEqual(s.capture(),insufficient);
    s.money=offer.cost;const earned=s.stats.earned;
    assert.equal(s.workshop.buyResearch('recipe-puree'),true);assert.equal(s.money,0);assert.equal(held(s.crafting.inventory,juice),0);
    assert.equal(s.workshop.accessible(puree),true);assert.equal(s.stats.earned,earned);
    const once=s.capture();assert.equal(s.workshop.buyResearch('recipe-puree'),false);assert.deepEqual(s.capture(),once);
    validateCosmicSave(captureCosmicSave(s));
});

test('research chains unlock every recipe without requiring their own output',()=>{
    const s=setup(4800);for(const p of planets.slice(1)){ownWorld(s,p.id);s.planets[p.id].departments[p.department].value=4800;}
    const pending=CRAFTING_RESEARCH.filter(t=>!s.workshop.researchComplete(t.id));
    while(pending.length){const index=pending.findIndex(t=>t.requires.every(id=>s.workshop.researchComplete(id))&&t.materials.every(i=>s.workshop.accessible(i.id)));assert.ok(index>=0,'No circular research or ingredient dependency');const tech=pending.splice(index,1)[0];
        for(const i of tech.materials)assert.equal(s.workshop.accessible(i.id),true,`${tech.id}: ${i.id} must be obtainable first`);
        purchase(s,tech.id);
    }
    assert.ok(CRAFTING_RECIPES.filter(r=>!r.planetId).every(r=>s.workshop.accessible(r.id)));
    assert.equal(s.workshop.slots,4);assert.equal(s.workshop.seconds(juice),5);
    for(const r of CRAFTING_RECIPES.filter(r=>!r.planetId)){assert.ok(r.seconds<r.legacySeconds);assert.ok(s.workshop.seconds(r.id)>=5&&s.workshop.seconds(r.id)<=300);}
    assert.equal(craftingSeconds({seconds:1000}),300);
    validateCosmicSave(captureCosmicSave(s));
});

test('station research starts waiting jobs in parallel without duplicating ingredients or outputs',()=>{
    const s=setup(1500);stock(s,apple,juiceInput*3);s.workshop.enqueue(juice);s.workshop.enqueue(juice);s.workshop.enqueue(juice);
    assert.equal(s.crafting.queue.filter(j=>j.status==='running').length,1);
    purchase(s,'craft-station-2');assert.equal(s.workshop.slots,2);
    assert.equal(s.crafting.queue.filter(j=>j.status==='running').length,2);assert.equal(held(s.crafting.inventory,apple),juiceInput);
    s.advance(8);assert.equal(held(s.crafting.inventory,juice),16);assert.equal(held(s.crafting.inventory,apple),0);
    s.advance(8);assert.equal(held(s.crafting.inventory,juice),24);assert.equal(s.crafting.queue.length,0);
    assert.equal(s.crafting.inventory[juice].value,juiceInput*3*2);validateCosmicSave(captureCosmicSave(s));
});

test('speed research improves earlier recipes while running jobs keep their quoted time',()=>{
    const s=setup(750);stock(s,apple,juiceInput*2);s.workshop.enqueue(juice);
    const first=s.crafting.queue[0];assert.equal(first.endsAt,8);
    purchase(s,'craft-speed-1');assert.equal(s.workshop.seconds(juice),7);assert.equal(first.endsAt,8);
    s.workshop.enqueue(juice);validateCosmicSave(captureCosmicSave(s));
    s.advance(8);assert.equal(held(s.crafting.inventory,juice),8);assert.equal(s.crafting.queue[0].endsAt,15);
    s.advance(6);assert.equal(held(s.crafting.inventory,juice),8);s.advance(1);assert.equal(held(s.crafting.inventory,juice),16);
});

test('parallel researched crafting and idle earnings match live play across save/load',()=>{
    const a=setup(1500);purchase(a,'craft-speed-1');purchase(a,'craft-station-2');purchase(a,'recipe-puree');
    stock(a,apple,juiceInput*20);stock(a,'product:fruit:strawberry',pureeInput*10);a.workshop.enqueue(juice,10);a.workshop.enqueue(puree,10);a.advance(3.25);
    const file=captureCosmicSave(a,100000),b=new CosmicSimulation();validateCosmicSave(file);
    a.advance(100.5);restoreCosmicSave(b,file,200500);assert.deepEqual(b.capture(),a.capture());
    const saved=captureCosmicSave(b,200500),c=new CosmicSimulation();restoreCosmicSave(c,saved,200500);assert.deepEqual(c.capture(),b.capture());
});

test('older saves retain learned recipes and in-progress legacy durations',()=>{
    const a=setup(700);stock(a,apple,juiceInput);a.workshop.enqueue(juice);
    const file=captureCosmicSave(a,100000),old=file.state.crafting;
    delete old.researchVersion;delete old.researched;delete old.legacyRecipes;
    delete old.queue[0].secondsPerBatch;old.queue[0].endsAt=20;
    validateCosmicSave(file);const b=new CosmicSimulation();restoreCosmicSave(b,file,100000);
    assert.equal(b.workshop.accessible(puree),true);assert.equal(b.workshop.researchOffer('recipe-puree').done,true);
    assert.equal(b.crafting.queue[0].endsAt,20);assert.equal(b.workshop.seconds(juice),8);
    b.advance(20);assert.equal(held(b.crafting.inventory,juice),8);validateCosmicSave(captureCosmicSave(b));
});

test('invalid research, missing prerequisites and forged running durations are rejected',()=>{
    const s=setup();stock(s,apple,juiceInput);s.workshop.enqueue(juice);const file=captureCosmicSave(s);
    for(const alter of [x=>x.researched.push('unknown'),x=>x.researched.push('craft-speed-2'),
        x=>x.legacyRecipes.push('crafted:fake'),x=>x.queue[0].secondsPerBatch=1]){
        const bad=structuredClone(file);alter(bad.state.crafting);assert.throws(()=>validateCosmicSave(bad));
    }
});

test('paused prestige cannot reset workshop research, jobs or inventory',()=>{
    const s=setup(1500);purchase(s,'craft-speed-1');purchase(s,'craft-station-2');purchase(s,'recipe-puree');
    for(const p of planets)ownWorld(s,p.id);s.researched=research.filter(r=>!r.galaxy).map(r=>r.id);s.stats.earned=s.stats.runEarned=1e100;
    const before=s.capture();assert.equal(s.prestigeOffer().ready,false);assert.equal(s.prestige(),false);assert.deepEqual(s.capture(),before);
    validateCosmicSave(captureCosmicSave(s));
});
