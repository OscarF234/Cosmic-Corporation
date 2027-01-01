import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {createTestMilestone} from '../src/cosmic/progressionTesting.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import {questGuide} from '../src/cosmic/questCopy.js';

test('the quest has one level target and keeps discovery benefits in its instructions',()=>{
    const sim=new CosmicSimulation(),before=sim.capture(),guide=questGuide(sim);
    assert.equal(guide.title,'Upgrade Verdara to level 10');
    assert.equal(guide.goal.fraction,0);
    assert.match(guide.steps.join(' '),/3× extra discovery profit/);
    assert.doesNotMatch(`${guide.title} ${guide.steps.join(' ')}`,/Banana/);
    assert.deepEqual(sim.capture(),before);
});

test('ingredient collection and restoring exports stay under the same level objective',()=>{
    const sim=createTestMilestone(4);sim.logistics.ships[0].level=2;
    sim.buyPackaging('venus');sim.buyPackaging('aurora');
    sim.planets.venus.departments.fruit.value=290;
    sim.planets.aurora.departments.bakery.value=200;
    sim.money=0;sim.recent=[];sim.crafting.inventory={};
    sim.workshop.toggleAutosell('product:fruit:apple',false);
    addMaterial(sim.crafting.inventory,'product:fruit:apple',15,1);

    const first=questGuide(sim);
    assert.equal(first.title,'Upgrade Verdara to level 300');
    assert.equal(first.action.kind,'select-product');
    assert.equal(first.steps.length,2);
    assert.match(first.steps[0],/select Apple/);
    assert.match(first.steps[1],/Upgrade to Lv 300/);
    assert.ok(sim.workshop.selectProduct(first.action.planetId,first.action.materialId));

    const collecting=questGuide(sim);
    assert.equal(collecting.action.kind,'inventory');
    assert.equal(collecting.goal.key,first.goal.key);
    assert.equal(collecting.goal.fraction,first.goal.fraction);
    assert.equal(collecting.actionLabel,'Open Inventory');
    assert.ok(collecting.steps[0].includes(`Collect ${Math.ceil(collecting.action.total)} × Apple`));
    addMaterial(sim.crafting.inventory,collecting.action.materialId,collecting.action.total-15,1);

    const restoring=questGuide(sim);
    assert.match(restoring.action.id,/resume:/);
    assert.equal(restoring.goal.key,first.goal.key);
    assert.ok(sim.workshop.selectProduct(restoring.action.planetId,restoring.action.materialId));

    const upgrading=questGuide(sim);
    assert.equal(upgrading.action.kind,'value');
    assert.equal(upgrading.title,first.title);
    assert.equal(upgrading.goal.key,first.goal.key);
    assert.equal(upgrading.steps.length,1);
});
