import test from 'node:test';
import assert from 'node:assert/strict';
import {measurePacing} from '../scripts/minute-pacing-check.mjs';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {MINUTE_PACING,referenceRevenue,expectedPacking} from '../src/cosmic/minutePacing.js';
import {departmentById} from '../src/cosmic/data.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

test('real deliveries preserve the introduction and transition to longer collection investments',()=>{
    const result=measurePacing({seconds:36000,packing:true});
    assert.equal(result.events.filter(e=>e.product).length,49);
    for(const event of result.events)assert.ok(event.gap>=60&&event.gap<=2400,JSON.stringify(event));
    assert.ok(result.events.slice(0,8).every(e=>e.gap<=120));
    assert.ok(result.events.slice(-10).every(e=>e.gap>=600));
    assert.ok(result.earned>0);
});

test('ordinary levels are modest while every discovery and revenue milestone has a substantial payoff',()=>{
    const s=new CosmicSimulation();
    for(let level=1;level<1000;level++){
        const before=s.product('venus','fruit',level),after=s.product('venus','fruit',level+1);
        if(before.id===after.id&&before.milestoneMultiplier===after.milestoneMultiplier)
            assert.ok(after.price/before.price<1.011,`Level ${level}`);
    }
    for(const product of departmentById.fruit.catalog.slice(1)){
        const reward=s.discoveryReward('venus','fruit',product.unlockLevel,product.unlockLevel-1);
        assert.ok(reward.totalSaleGain>=3&&reward.afterRevenue>reward.beforeRevenue*3);
    }
    const packing=s.packagingOffer('venus');assert.ok(packing.projectedAfter>packing.projectedBefore*1.2);
});

test('research and expansion use fixed earning-time investments without clocks or cash affecting quotes',()=>{
    const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=300;
    const quote=s.planetOffer('aurora'),rate=referenceRevenue(300,0,expectedPacking(300));
    assert.ok(quote.cost>=rate*MINUTE_PACING.expansionSeconds);
    s.money=1e100;s.advance(60);
    assert.equal(s.planetOffer('aurora').cost,quote.cost);
    s.planets.venus.departments.fruit.value=250;s.workshop.unlock(false);
    const research=s.workshop.researchOffer('recipe-pressed-apple-juice');
    assert.ok(research.cost>=referenceRevenue(250,0,expectedPacking(250))*60);
});

test('the slower curve preserves saved levels, purchased bonuses, cargo and offline receipts',()=>{
    const a=new CosmicSimulation();a.money=1e20;a.buyUpgrade('venus','fruit','value',100);a.buyPackaging('venus');a.advance(4.25);
    const saved=captureCosmicSave(a,100000),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,100000);
    assert.deepEqual(copy.capture(),a.capture());
    a.advance(600);restoreCosmicSave(copy,saved,700000);assert.deepEqual(copy.capture(),a.capture());
});
