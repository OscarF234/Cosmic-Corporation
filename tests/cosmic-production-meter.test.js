import test from 'node:test';
import assert from 'node:assert/strict';
import {ProductionMeter} from '../src/cosmic/productionMeter.js';

test('production meter only celebrates completed, recorded units, never opening/preview/idle catch-up',()=>{
    const meter=new ProductionMeter();
    assert.equal(meter.sample(10.7,10,0,.7).completed,0,'Opening a panel is quiet');
    const preview=meter.sample(10.7,10,.9,.7);
    assert.equal(preview.completed,0);assert.equal(preview.progress,.99);
    assert.equal(meter.sample(11.4,11,0,.7).completed,1);
    assert.equal(meter.sample(11.4,11,.2,.7).completed,0,'A frame cannot celebrate the same unit again');
    assert.equal(meter.sample(100,100,0,.7).completed,0,'Offline catch-up is quiet');
    assert.equal(meter.sample(150,101,0,50).completed,50,'High output can be represented by one capped burst');
});
