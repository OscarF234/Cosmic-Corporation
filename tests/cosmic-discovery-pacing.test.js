import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {discoveryProbe} from '../scripts/discovery-pacing.mjs';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

test('real delivered income supports a quick introduction and regular first-ten discoveries without boosts',()=>{
    const result=discoveryProbe({profile:'balanced',seconds:900,stopAtProduct:10});
    assert.equal(result.products.length,9);assert.equal(result.boostUses.length,0);
    assert.ok(result.products[0].second>=8&&result.products[0].second<=23,'The first discovery follows an earned shipment');
    assert.ok(result.products[1].gap>=10&&result.products[1].gap<=45);
    for(const p of result.products.filter(p=>p.number>=6))assert.ok(p.gap>0&&p.gap<=210,`${p.number}: ${p.gap}s`);
    assert.ok(result.products.at(-1).second<600,'Larger rewards accelerate the opening without raising prices to cancel them');
    assert.ok(result.final.money>=0);assert.ok(result.final.delivered>0);
});

test('time alone never discovers a product, and quote prices do not depend on elapsed time',()=>{
    const s=new CosmicSimulation(),cost=s.quote('venus','fruit','level').cost;
    s.advance(3600,{emitEvents:false});
    assert.equal(s.product('venus','fruit').name,'Apple');assert.equal(s.discoveries.length,1);
    assert.equal(s.quote('venus','fruit','level').cost,cost);assert.ok(s.stats.earned>0);
});

test('Hearthwyn is attainable with Verdara held at level 300 and earned delivery money',()=>{
    const run=discoveryProbe({profile:'balanced',seconds:900,stopAtProduct:10,captureEnd:true});
    const s=new CosmicSimulation();restoreCosmicSave(s,run.endSave,run.endSave.savedAt);
    assert.equal(s.planets.venus.departments.fruit.value,300);
    const starts=s.elapsed;
    while(!s.planetOffer('aurora').canBuy&&s.elapsed-starts<180)s.advance(1,{emitEvents:false});
    assert.equal(s.buyPlanet('aurora'),true,'Actual deliveries can fund expansion without another Product Level');
    assert.equal(s.planets.venus.departments.fruit.value,300);
    assert.ok(s.money>=0);
});

test('stronger discovery rewards accelerate the isolated no-materials probe while purchases still spend real income',()=>{
    const run=discoveryProbe({profile:'balanced',seconds:3600});
    assert.equal(run.products.at(-1).number,50);
    for(const product of run.products.filter(p=>p.number>=21))
        assert.ok(product.gap>0&&product.gap<=5400,`${product.number}: ${product.gap}s`);
    assert.ok(run.products.at(-1).second>run.products[8].second);
    assert.ok(run.packaging[0].second>run.products[0].second);
    for(let i=1;i<run.packaging.length;i++)
        assert.ok(run.packaging[i].second>run.packaging[i-1].second);
    assert.ok(run.final.money>=0);assert.ok(run.final.delivered>0);
});

test('a logistics-focused player advances products before saving for distant packaging anchors',()=>{
    const run=discoveryProbe({profile:'shipping',seconds:2*3600,stopAtProduct:15});
    assert.equal(run.products.at(-1).number,15);
    assert.ok(run.packaging.length>=2);
    assert.ok(run.final.money>=0);
});

test('Packaging and Shipping improves actual delivered income, not merely a projected statistic',()=>{
    const a=new CosmicSimulation();a.planets.venus.departments.fruit.value=300;
    a.money=a.packagingOffer('venus').cost;a.evaluateQuests();
    const saved=captureCosmicSave(a,10000),b=new CosmicSimulation();restoreCosmicSave(b,saved,saved.savedAt);
    assert.equal(b.buyPackaging('venus'),true);assert.equal(b.money,0);
    a.advance(600,{emitEvents:false});b.advance(600,{emitEvents:false});
    assert.ok(b.stats.earned>a.stats.earned*1.2);
    assert.ok(b.stats.delivered>a.stats.delivered*1.2);
});
