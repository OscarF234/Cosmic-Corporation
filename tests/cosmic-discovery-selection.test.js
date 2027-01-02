import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';
import {departmentById} from '../src/cosmic/data.js';

function setup(level=299){
    const s=new CosmicSimulation({materialUpgrades:false});s.planets.venus.departments.fruit.value=level;
    s.workshop.unlock(false);s.money=1e100;s.workshop.selectProduct('venus','product:fruit:apple');return s;
}

test('discovering a product immediately selects it and routes new production to it',()=>{
    const s=setup();s.advance(3);const cargo=structuredClone(s.cargo),stock=structuredClone(s.planets.venus.departments.fruit.stock);
    const next=s.product('venus','fruit',300);assert.equal(s.buyUpgrade('venus','fruit','level'),true);
    assert.equal(s.workshop.primaryProduct('venus').product.id,next.id);
    assert.deepEqual(s.workshop.allocation('venus'),{[`product:fruit:${next.id}`]:100});
    assert.equal(s.productionPlan()[0].outputs[0].product.id,next.id);
    assert.deepEqual(s.cargo,cargo);assert.deepEqual(s.planets.venus.departments.fruit.stock,stock);
});

test('ordinary levels and failed purchases retain the chosen ingredient',()=>{
    const s=setup(300);assert.equal(s.buyUpgrade('venus','fruit','level'),true);
    assert.equal(s.workshop.primaryProduct('venus').product.id,'apple');
    s.planets.venus.departments.fruit.value=374;s.money=0;
    assert.equal(s.buyUpgrade('venus','fruit','level'),false);assert.equal(s.workshop.primaryProduct('venus').product.id,'apple');
});

test('bulk discoveries select the final unlocked product, including previously known discoveries',()=>{
    const s=setup();s.remember('fruit',s.product('venus','fruit',399).id);
    assert.equal(s.buyUpgrade('venus','fruit','level',100),true);
    assert.equal(s.workshop.primaryProduct('venus').product.id,s.product('venus','fruit',399).id);
    assert.equal(s.drainEvents().findLast(e=>e.kind==='product').firstTime,false);
});

test('discovery replaces split production but preserves saved plans, policies and other planets',()=>{
    const next=departmentById.fruit.catalog.find(p=>p.unlockLevel>2000);
    const s=setup(next.unlockLevel-1);s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;
    s.workshop.selectProduct('aurora','product:bakery:white-bread');
    assert.equal(s.workshop.setAllocations('venus',{'product:fruit:apple':40,'product:fruit:banana':60}),true);
    s.workshop.saveProfile('venus');s.workshop.setPolicy('product:fruit:apple','store');
    const profiles=structuredClone(s.crafting.profiles),policies=structuredClone(s.crafting.policies),other=structuredClone(s.crafting.allocations.aurora);
    assert.equal(s.buyUpgrade('venus','fruit','level'),true);
    assert.deepEqual(s.workshop.allocation('venus'),{[`product:fruit:${s.product('venus','fruit').id}`]:100});
    assert.deepEqual(s.crafting.profiles,profiles);assert.deepEqual(s.crafting.policies,policies);assert.deepEqual(s.crafting.allocations.aurora,other);
    const save=captureCosmicSave(s,100000),copy=new CosmicSimulation({materialUpgrades:false});restoreCosmicSave(copy,save,100000);
    assert.equal(copy.workshop.primaryProduct('venus').id,s.workshop.primaryProduct('venus').id);
});
