import test from 'node:test';
import assert from 'node:assert/strict';
import {DeliveryAccumulator,deliveryImpact,formatDelivery} from '../src/cosmic/deliveryFeedback.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

test('only paid receipts create income feedback; all shown plus pending value equals actual earnings',()=>{
    const simulation=new CosmicSimulation(),receipts=new DeliveryAccumulator(),initialCash=simulation.money;
    let shown=0;
    for(let frame=0;frame<160;frame++) {
        simulation.advance(.25);receipts.add(simulation.drainEvents());receipts.advance(.25);
        const receipt=receipts.take();if(receipt)shown+=receipt.value;
        assert.ok(Math.abs(receipts.receivedValue-simulation.stats.earned)<1e-8);
        assert.ok(Math.abs(shown+receipts.pendingValue-simulation.stats.earned)<1e-8);
        if(simulation.stats.earned===0)assert.equal(shown,0,'Goods in stock and in transit never create a cash popup');
    }
    assert.ok(shown>0);assert.ok(Math.abs(simulation.money-initialCash-receipts.receivedValue)<1e-8);
});

test('concurrent/frequent receipts aggregate without losing values or repeating them',()=>{
    const receipts=new DeliveryAccumulator();
    receipts.add([{kind:'departure',planetId:'venus',value:1e9},{kind:'production',value:3},
        {kind:'delivery',planetId:'venus',value:10},{kind:'delivery',planetId:'mars',value:20}]);
    assert.equal(receipts.take(),null);receipts.advance(.11);
    assert.deepEqual(receipts.take(),{value:30,count:2,sources:['venus','mars']});
    assert.equal(receipts.take(),null);
    for(let i=0;i<1000;i++)receipts.add([{kind:'delivery',planetId:'venus',value:.25}]);
    assert.equal(receipts.take(),null,'Rate limit should queue, not drop, credited amounts');
    receipts.advance(.81);assert.deepEqual(receipts.take(),{value:250,count:1000,sources:['venus']});
    assert.equal(receipts.shownValue,280);assert.equal(receipts.pendingValue,0);
    receipts.add([{kind:'delivery',value:NaN},{kind:'delivery',value:Infinity},{kind:'delivery',value:-1}]);
    assert.equal(receipts.receivedValue,280);
});

test('larger payments increase bounded visual impact without changing economy/save state',()=>{
    assert.equal(formatDelivery(2.0999999999999996),'$2.1');
    assert.equal(formatDelivery(14),'$14');
    assert.ok(deliveryImpact(1e5)>deliveryImpact(14));assert.equal(deliveryImpact(1e50),1);
    const simulation=new CosmicSimulation();simulation.advance(11);
    const before=captureCosmicSave(simulation,1000),receipts=new DeliveryAccumulator();
    receipts.add(simulation.drainEvents());receipts.advance(1);receipts.take();
    assert.deepEqual(captureCosmicSave(simulation,1000),before);
    const restored=new CosmicSimulation();restoreCosmicSave(restored,before,1000);
    assert.deepEqual(restored.drainEvents(),[],'Loading must not replay historical deliveries');
    receipts.clear();assert.equal(receipts.receivedValue,0);assert.equal(receipts.take(),null);
});
