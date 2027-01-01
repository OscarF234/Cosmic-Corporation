import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {createTestMilestone} from '../src/cosmic/progressionTesting.js';
import {shortGoalComplete} from '../src/cosmic/shortGoals.js';
import {nextLevelMilestone,goalCompletionText,questResearchDescription} from '../src/cosmic/goalMilestones.js';
import {planetById} from '../src/cosmic/data.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {goalProgress} from '../src/cosmic/goalProgress.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import {CRAFTING_RECIPE_BY_ID as recipeDefinitions} from '../src/cosmic/craftingRecipes.js';

test('near-term goals end at meaningful milestones and never mutate the saved corporation',()=>{
    for(let stage=0;stage<9;stage++){
        const sim=createTestMilestone(stage),before=sim.capture(),goal=sim.nextGoal();
        assert.ok(goal.text&&goal.detail&&goal.screen);assert.deepEqual(sim.capture(),before);
        if(goal.kind==='value'){
            assert.ok(goal.milestone);assert.ok(goal.completion);assert.doesNotMatch(goal.text,/reach Lv/);
            const next=nextLevelMilestone(sim,planetById[goal.planetId],goal.targetLevel);
            assert.equal(next.targetLevel,goal.targetLevel);
        }
        const progress=goalProgress(sim);assert.ok(progress.fraction>=0&&progress.fraction<=1);
        assert.deepEqual(sim.capture(),before);
    }
    const sim=new CosmicSimulation({materialUpgrades:false});sim.planets.venus.departments.fruit.value=150;
    sim.logistics.ships[0].level=2;sim.money=1e12;
    sim.network.purchase('courier');sim.network.assign(sim.logistics.ships.at(-1).id,{source:'venus',destination:'earth'});
    sim.buyPackaging('venus');
    assert.equal(sim.nextGoal().targetLevel,200,'End at the next discovery rather than empty level 175 or the entire expansion gate');
    assert.match(sim.nextGoal().text,/Discover a new product/);assert.doesNotMatch(sim.nextGoal().detail,/Mango/);assert.match(sim.nextGoal().detail,/3× extra discovery profit/);
});

test('fleet lessons require a real purchase, then a confirmed exclusive assignment',()=>{
    const sim=new CosmicSimulation();sim.planets.venus.departments.fruit.value=100;sim.money=sim.network.purchaseOffer('courier').cost;
    const buy=sim.nextGoal();assert.equal(buy.kind,'buy-ship');assert.equal(buy.fleetTab,'shipyard');
    assert.equal(shortGoalComplete(sim,buy),false);assert.equal(goalProgress(sim).ready,true);
    assert.ok(sim.network.purchase(buy.shipType));assert.equal(shortGoalComplete(sim,buy),true);
    const assign=sim.nextGoal();assert.equal(assign.kind,'assign');assert.equal(shortGoalComplete(sim,assign),false);
    assert.equal(sim.network.assign(assign.shipId,assign.route).ok,true);
    assert.equal(shortGoalComplete(sim,assign),true);assert.ok(sim.questClaims.includes('venus:fleet'));
    const reward=sim.permanentIncome;sim.evaluateQuests();assert.equal(sim.permanentIncome,reward);
    assert.notEqual(sim.nextGoal().kind,'assign');
});

test('a newly owned world gets a shipping task before any long-term growth target',()=>{
    const sim=createTestMilestone(3);sim.network.park(sim.logistics.ships.find(s=>s.source==='aurora').id);
    sim.advance(400);const ship=sim.logistics.ships.find(s=>s.source==='aurora');sim.network.unassign(ship.id);
    const task=sim.nextGoal();assert.equal(task.kind,'assign');assert.equal(task.planetId,'aurora');
    assert.equal(task.route.destination,'earth');assert.equal(task.shipId,ship.id);
    assert.equal(sim.network.assign(ship.id,task.route).queued,true);
    assert.match(sim.nextGoal().text,/is queued/);
    sim.advance(300);assert.equal(shortGoalComplete(sim,task),true);
});

test('research lessons prepare actual ingredients, craft a small job, and then buy the correct node',()=>{
    const sim=createTestMilestone(4);sim.materialUpgrades=false;sim.planets.venus.departments.fruit.value=750;
    sim.logistics.ships[0].level=2;sim.money=1e20;sim.crafting.inventory={};
    assert.ok(sim.workshop.buyResearch('recipe-pressed-apple-juice'));
    sim.buyPackaging('venus');sim.buyPackaging('aurora');
    let goal=sim.nextGoal();assert.equal(goal.kind,'research');assert.equal(goal.research,'craft-speed-1');
    assert.ok(sim.workshop.buyResearch(goal.research));assert.equal(shortGoalComplete(sim,goal),true);
    goal=sim.nextGoal();assert.equal(goal.kind,'retain');assert.equal(goal.materialId,'product:fruit:apple');
    assert.ok(sim.workshop.toggleAutosell(goal.materialId,false));
    goal=sim.nextGoal();assert.equal(goal.kind,'select-product');assert.ok(sim.workshop.selectProduct(goal.planetId,goal.materialId));
    const recipe=recipeDefinitions['crafted:pressed-apple-juice'],required=CRAFTING_RESEARCH.find(t=>t.id==='recipe-puree').materials[0].quantity;
    const batches=Math.ceil(required/recipe.output);
    goal=sim.nextGoal();assert.equal(goal.kind,'inventory');assert.equal(goal.total,recipe.ingredients[0].quantity*batches);
    sim.advance(120);goal=sim.nextGoal();assert.equal(goal.kind,'craft');assert.equal(goal.recipeId,recipe.id);assert.equal(goal.total,required);
    assert.ok(sim.workshop.enqueue(goal.recipeId,batches));sim.advance(sim.workshop.seconds(goal.recipeId)*batches);
    goal=sim.nextGoal();assert.equal(goal.kind,'select-product');assert.match(goal.text,/Resume/);
    assert.ok(sim.workshop.selectProduct(goal.planetId,goal.materialId));
    goal=sim.nextGoal();assert.equal(goal.kind,'research');assert.equal(goal.research,'recipe-puree');
    assert.ok(sim.workshop.buyResearch(goal.research));assert.equal(shortGoalComplete(sim,goal),true);
    assert.equal(sim.workshop.primaryProduct('venus').product.id,sim.product('venus','fruit').id,'Valuable exports resume before the next research investment');
});

test('completed research and fleet lessons remain completed across loading an existing save',()=>{
    const sim=createTestMilestone(4);sim.logistics.ships[0].level=2;
    sim.crafting.researched=['recipe-pressed-apple-juice','craft-speed-1'];const expected=sim.nextGoal();
    const saved=captureCosmicSave(sim,1000000),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,1000000);
    assert.deepEqual(copy.nextGoal(),expected);assert.deepEqual(copy.questClaims,sim.questClaims);
    validateCosmicSave(captureCosmicSave(copy,1000000));
});

test('an oversized waiting craft points to its queue rather than requesting duplicate batches',()=>{
    const sim=createTestMilestone(4);sim.planets.venus.departments.fruit.value=750;sim.logistics.ships[0].level=2;
    sim.crafting.researched=['recipe-pressed-apple-juice','craft-speed-1'];sim.crafting.inventory={};
    sim.money=sim.packagingOffer('venus').cost+sim.packagingOffer('aurora').cost;
    sim.buyPackaging('venus');sim.buyPackaging('aurora');
    sim.workshop.toggleAutosell('product:fruit:apple',false);sim.workshop.selectProduct('venus','product:fruit:apple');
    assert.ok(sim.workshop.enqueue('crafted:pressed-apple-juice',1000));
    const goal=sim.nextGoal();assert.equal(goal.kind,'queue-help');assert.equal(goal.screen,'queue');
    assert.equal(sim.crafting.queue.length,1);assert.ok(sim.workshop.cancel(goal.queuedJobId));
    assert.equal(shortGoalComplete(sim,goal),true);
});

test('a full fleet gets a reuse task rather than an impossible ship purchase',()=>{
    const sim=new CosmicSimulation();sim.money=1e200;sim.planets.venus.departments.fruit.value=300;
    sim.buyPlanet('aurora');
    while(sim.logistics.ships.length<400){sim.network.purchase('courier');const ship=sim.logistics.ships.at(-1);sim.network.assign(ship.id,{source:'venus',destination:'earth'});}
    const goal=sim.nextGoal();assert.equal(goal.kind,'assign');assert.equal(goal.planetId,'aurora');
    assert.match(goal.detail,/fleet is full/);assert.ok(sim.logistics.ships.some(s=>s.id===goal.shipId));
    assert.equal(sim.logistics.ships.length,400);
});

test('ingredient collection does not oscillate between producing Apples and resuming exports',()=>{
    const sim=createTestMilestone(4);sim.logistics.ships[0].level=2;
    sim.buyPackaging('venus');sim.buyPackaging('aurora');
    sim.planets.venus.departments.fruit.value=290;sim.planets.aurora.departments.bakery.value=1;
    sim.money=0;sim.recent=[];sim.crafting.inventory={};
    sim.workshop.toggleAutosell('product:fruit:apple',false);
    addMaterial(sim.crafting.inventory,'product:fruit:apple',15,1);
    // The comeback becomes available after a real discovery on the frontier.
    sim.planets.aurora.departments.bakery.value=200;
    const produce=sim.nextGoal();assert.equal(produce.kind,'select-product');
    assert.ok(sim.workshop.selectProduct(produce.planetId,produce.materialId));
    const collect=sim.nextGoal();assert.equal(collect.kind,'inventory');assert.ok(collect.total>15);
    addMaterial(sim.crafting.inventory,collect.materialId,collect.total-15,1);
    const resume=sim.nextGoal();assert.equal(resume.kind,'select-product');assert.match(resume.text,/Resume/);
    assert.ok(sim.workshop.selectProduct(resume.planetId,resume.materialId));
    const levels=sim.nextGoal();assert.equal(levels.kind,'value');assert.equal(levels.targetLevel,300);
});

test('new-world discoveries alternate with useful returns rather than grinding the old expansion gate',()=>{
    const sim=createTestMilestone(3);sim.materialUpgrades=false;sim.money=1e30;
    sim.crafting.researched=['recipe-pressed-apple-juice'];
    sim.planets.aurora.departments.bakery.value=1;sim.logistics.ships[0].level=2;sim.buyPackaging('venus');
    let goal=sim.nextGoal();assert.equal(goal.planetId,'aurora');assert.equal(goal.targetLevel,10);
    sim.planets.aurora.departments.bakery.value=10;
    goal=sim.nextGoal();assert.equal(goal.planetId,'venus');assert.equal(goal.targetLevel,375);assert.match(goal.detail,/Return to Verdara/);
    sim.planets.venus.departments.fruit.value=375;
    goal=sim.nextGoal();assert.equal(goal.planetId,'aurora');assert.equal(goal.targetLevel,25);
    sim.planets.aurora.departments.bakery.value=25;
    goal=sim.nextGoal();assert.equal(goal.planetId,'aurora');assert.equal(goal.targetLevel,50);
    sim.planets.aurora.departments.bakery.value=50;
    goal=sim.nextGoal();assert.equal(goal.planetId,'venus');assert.equal(goal.targetLevel,400);
});

test('staggered revenue milestones and research capabilities count as real outcomes',()=>{
    const sim=createTestMilestone(4);sim.materialUpgrades=false;
    sim.planets.aurora.departments.bakery.value=50;
    const revenue=nextLevelMilestone(sim,planetById.aurora);
    assert.equal(revenue.targetLevel,60);assert.equal(revenue.kind,'revenue');assert.match(revenue.benefit,/2× department revenue/);
    sim.planets.venus.departments.fruit.value=399;
    const research=nextLevelMilestone(sim,planetById.venus);
    assert.equal(research.targetLevel,400);assert.equal(research.kind,'research-level');
    assert.match(research.benefit,/becomes researchable/);assert.match(research.completion,/can now be researched/);
    sim.planets.venus.departments.fruit.value=249;
    assert.equal(nextLevelMilestone(sim,planetById.venus).kind,'workshop');
});

test('a discovery goal stays the same through intermediate levels and acknowledges its actual benefit',()=>{
    const sim=new CosmicSimulation({materialUpgrades:false});sim.planets.venus.departments.fruit.value=150;sim.money=1e30;
    sim.logistics.ships[0].level=2;sim.network.purchase('courier');sim.network.assign(sim.logistics.ships.at(-1).id,{source:'venus',destination:'earth'});sim.buyPackaging('venus');
    const initial=sim.nextGoal();sim.planets.venus.departments.fruit.value=175;
    assert.equal(sim.nextGoal().id,initial.id);assert.equal(shortGoalComplete(sim,initial),false);
    sim.planets.venus.departments.fruit.value=200;
    assert.equal(shortGoalComplete(sim,initial),true);assert.match(goalCompletionText(initial),/Mango discovered/);assert.match(goalCompletionText(initial),/3× extra discovery profit/);
});

test('multiple older planets have comeback threads and expensive returns do not block frontier growth',()=>{
    const sim=createTestMilestone(5);sim.materialUpgrades=false;sim.money=1e60;
    sim.planets.venus.departments.fruit.value=2000;sim.planets.aurora.departments.bakery.value=1050;sim.planets.cinder.departments.clothing.value=10;
    sim.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.level<=2000).map(t=>t.id);
    for(const id of ['venus','aurora','cinder']){const p=planetById[id];sim.planets[id].departments[p.department].mastery=sim.productMastery(id,p.department);}
    sim.logistics.ships[0].level=2;for(const id of ['venus','aurora'])sim.buyPackaging(id);
    let goal=sim.nextGoal();assert.equal(goal.planetId,'aurora');assert.equal(goal.targetLevel,1150);
    sim.planets.aurora.departments.bakery.value=1150;
    goal=sim.nextGoal();assert.equal(goal.planetId,'cinder');assert.equal(goal.targetLevel,25);
    const before=sim.capture(),saved=captureCosmicSave(sim,1000000),copy=new CosmicSimulation();
    restoreCosmicSave(copy,saved,1000000);assert.deepEqual(copy.nextGoal(),goal);assert.deepEqual(sim.capture(),before);
    sim.money=0;sim.planets.aurora.departments.bakery.value=1050;
    assert.ok(sim.nextGoal().text,'The guide still provides an actionable milestone with the stronger export potential');
});

test('quest titles and benefits hide undiscovered products, including research and coinciding discoveries',()=>{
    const sim=new CosmicSimulation({materialUpgrades:false});
    const first=sim.nextGoal();assert.equal(first.text,'Discover a new product · Verdara');
    assert.doesNotMatch(first.detail,/Banana/);assert.match(first.detail,/Lv 10/);assert.match(first.detail,/3× extra discovery profit/);
    sim.planets.venus.departments.fruit.value=675;
    const next=nextLevelMilestone(sim,planetById.venus);
    assert.equal(next.targetLevel,750);assert.doesNotMatch(`${next.text} ${next.name} ${next.benefit}`,/Passion Fruit|Strawberry Puree/);
    const tech=CRAFTING_RESEARCH.find(t=>t.id==='recipe-puree');
    assert.equal(questResearchDescription(sim,tech),'Unlock a new crafting recipe.');
    sim.planets.venus.departments.fruit.value=750;sim.workshop.unlock(false);sim.crafting.researched.push('recipe-puree');
    assert.equal(questResearchDescription(sim,tech),tech.description);
});

test('product names are revealed by completion and remain usable for previously discovered products',()=>{
    const sim=new CosmicSimulation({materialUpgrades:false});sim.money=1e6;
    const first=sim.nextGoal();assert.doesNotMatch(first.text,/Banana/);
    for(let i=0;i<9;i++)assert.ok(sim.buyUpgrade('venus','fruit','value'));
    assert.equal(shortGoalComplete(sim,first),true);assert.match(goalCompletionText(first),/Banana discovered/);
    assert.doesNotMatch(sim.nextGoal().text,/Orange/);
    sim.planets.venus.departments.fruit.value=1;
    assert.equal(sim.nextGoal().text,'Discover Banana · Verdara','A known collection item is no longer a spoiler');
});
