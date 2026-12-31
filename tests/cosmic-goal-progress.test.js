import test from 'node:test';
import assert from 'node:assert/strict';
import {goalProgress} from '../src/cosmic/goalProgress.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';

test('goal progress follows real levels, is bounded and changes identity for the next objective',()=>{
    const s=new CosmicSimulation(),before=s.capture();
    const initial=goalProgress(s);assert.equal(initial.fraction,0);assert.equal(initial.targetLevel,10);
    assert.deepEqual(s.capture(),before,'Readout cannot change progression');
    s.planets.venus.departments.fruit.value=5;
    assert.equal(goalProgress(s).fraction,4/9);assert.equal(goalProgress(s).key,initial.key);
    s.planets.venus.departments.fruit.value=10;
    assert.equal(goalProgress(s).fraction,0);assert.notEqual(goalProgress(s).key,initial.key);
    s.planets.venus.departments.fruit.value=25;
    assert.notEqual(goalProgress(s).key,initial.key);
    assert.equal(goalProgress(s,{kind:'value',planetId:'venus',department:'fruit',targetLevel:10}).fraction,1);
});

test('purchase and research goals track actual available funds and transport goals track fleet levels',()=>{
    const s=new CosmicSimulation();s.money=20;
    const planetGoal={kind:'planet',planetId:'mars'};
    assert.equal(goalProgress(s,planetGoal).fraction,20/s.planetOffer('mars').cost);
    const researchGoal={kind:'research',research:'production'};
    assert.equal(goalProgress(s,researchGoal).fraction,20/s.researchOffer('production').cost);
    s.planets.venus.transport=3;
    assert.equal(goalProgress(s,{kind:'transport',planetId:'venus',targetLevel:5}).fraction,.6);
    s.money=0;assert.equal(goalProgress(s,planetGoal).fraction,0);
});
