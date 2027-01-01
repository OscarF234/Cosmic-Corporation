import test from 'node:test';
import assert from 'node:assert/strict';
import {questCopy} from '../src/cosmic/questCopy.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {createTestMilestone} from '../src/cosmic/progressionTesting.js';
import {goalProgress} from '../src/cosmic/goalProgress.js';

test('discovery headline states the outcome while the instructions name the planet, upgrade and level',()=>{
    const sim=new CosmicSimulation(),goal=sim.nextGoal(),copy=questCopy(goal);
    assert.equal(copy.title,'Upgrade Verdara to level 10');
    assert.match(copy.instructions,/Verdara → Product Level → Upgrade to Lv 10/);
    assert.match(copy.instructions,/extra discovery profit/);
    assert.doesNotMatch(`${copy.title} ${copy.instructions}`,/Banana/);
});

test('fleet outcomes are separate from the ship actions needed to achieve them',()=>{
    const assign={kind:'assign',planetId:'venus',shipId:7,route:{source:'venus',destination:'earth'},text:'Assign ship #7: Verdara → Earth'};
    const copy=questCopy(assign);
    assert.equal(copy.title,"Deliver Verdara's products to Earth");
    assert.match(copy.instructions,/Fleet → My ships → ship #7/);
    assert.match(copy.instructions,/Confirm.*Verdara → Earth/);
    const queued=questCopy({...assign,route:undefined,detail:'It will finish its current trip before changing jobs.'});
    assert.match(queued.instructions,/already queued/);
    assert.match(queued.instructions,/finish its current trip/);
    assert.doesNotMatch(queued.instructions,/Confirm/);
});

test('inventory and production objectives put configuration steps in the smaller copy',()=>{
    const base={planetId:'venus',materialId:'product:fruit:apple'};
    assert.deepEqual(questCopy({...base,kind:'retain'}),{title:'Stockpile Apple',instructions:'Inventory → Apple → turn Auto-sell off. Delivered items will stay in inventory.'});
    const produce=questCopy({...base,kind:'select-product',id:'produce:apple'});
    assert.equal(produce.title,'Build your Apple stockpile');assert.match(produce.instructions,/select Apple in the product row/);
    const resume=questCopy({...base,kind:'select-product',id:'resume:venus:apple'});
    assert.equal(resume.title,"Restore Verdara's export income");assert.doesNotMatch(resume.instructions,/Auto-sell off/);
});

test('formatting objectives never changes quest selection, navigation, progress or saved state',()=>{
    for(let stage=0;stage<9;stage++){
        const sim=createTestMilestone(stage),goal=goalProgress(sim),saved=sim.capture(),original=structuredClone(goal);
        const copy=questCopy(goal);
        assert.ok(copy.title&&copy.instructions);assert.doesNotMatch(`${copy.title} ${copy.instructions}`,/undefined/);
        assert.deepEqual(goal,original);assert.deepEqual(sim.capture(),saved);assert.deepEqual(goalProgress(sim),goal);
    }
});
