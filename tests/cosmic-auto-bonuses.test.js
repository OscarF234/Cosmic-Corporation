import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';
import {ProductionMeter} from '../src/cosmic/productionMeter.js';

test('bulk and individual value purchases pay the same costs when crossing automatic bonuses',()=>{
    for(const start of [140,440]) {
        const bulk=new CosmicSimulation({materialUpgrades:false}),single=new CosmicSimulation({materialUpgrades:false});
        for(const s of [bulk,single]) {s.money=1e30;s.planets.venus.departments.fruit.value=start;}
        const quote=bulk.quote('venus','fruit','value',100);
        assert.equal(bulk.buyUpgrade('venus','fruit','value',100),true);
        let singleCost=0;
        for(let i=0;i<100;i++) {singleCost+=single.quote('venus','fruit','value',1).cost;assert.equal(single.buyUpgrade('venus','fruit','value',1),true);}
        assert.equal(quote.cost,singleCost);
        assert.equal(bulk.product('venus','fruit').price,single.product('venus','fruit').price);
        assert.equal(bulk.planets.venus.departments.fruit.mastery,single.planets.venus.departments.fruit.mastery);
    }
});

test('old earned/paid milestones are honored without spending money or replaying unlocks',()=>{
    for(const alreadyPaid of [0,1]) {
        const s=new CosmicSimulation({materialUpgrades:false});s.planets.venus.departments.fruit.value=150;
        s.planets.venus.departments.fruit.mastery=alreadyPaid;
        const save=captureCosmicSave(s,10000),copy=new CosmicSimulation({materialUpgrades:false});restoreCosmicSave(copy,save,save.savedAt);
        assert.equal(copy.money,s.money);assert.equal(copy.planets.venus.departments.fruit.mastery,alreadyPaid);
        assert.equal(copy.productMastery('venus','fruit'),2);
        assert.equal(copy.product('venus','fruit').price,s.product('venus','fruit').price);
        assert.deepEqual(copy.drainEvents(),[]);assert.equal(copy.buyBreakthrough('venus','fruit'),false);
    }
});

test('production readout records actual manufacturing without changing goods, cash or save schema',()=>{
    const s=new CosmicSimulation({materialUpgrades:false}),meter=new ProductionMeter();
    meter.sample(0,s.elapsed,s.fraction,s.rate('venus','fruit'));
    s.advance(1);assert.equal(s.productionUnits.get('venus:fruit'),s.stats.produced);
    assert.equal(meter.sample(s.productionUnits.get('venus:fruit'),s.elapsed,s.fraction,s.rate('venus','fruit')).completed,0);
    s.advance(1);
    assert.equal(meter.sample(s.productionUnits.get('venus:fruit'),s.elapsed,s.fraction,s.rate('venus','fruit')).completed,1);
    assert.equal(s.money,25);assert.equal(s.capture().productionUnits,undefined);
    const copy=new CosmicSimulation({materialUpgrades:false}),save=captureCosmicSave(s,10000);restoreCosmicSave(copy,save,save.savedAt);
    assert.equal(copy.productionUnits.size,0,'Historical completions never replay on restore');
});
