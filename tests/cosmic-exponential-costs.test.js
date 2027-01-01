import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets} from '../src/cosmic/data.js';
import {DISCOVERY_PACING,levelInvestmentCost,legacyLevelInvestmentCost,pacingPremium} from '../src/cosmic/discoveryPacing.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

test('every planet has finite nondecreasing level prices through every discovery and milestone',()=>{
    for(const planet of planets) {
        const s=new CosmicSimulation();let previous=0;
        for(let level=1;level<=ECONOMY.maxProductLevel;level++) {
            const cost=s.upgradeCost(planet.id,planet.department,'level',level);
            assert.ok(Number.isFinite(cost)&&cost>=previous,`${planet.name} level ${level}: ${previous} -> ${cost}`);
            previous=cost;
        }
    }
});

test('historical price segments remain reproducible and current prices never reset at discoveries',()=>{
    const anchors=DISCOVERY_PACING.levelCostAnchors;
    for(let i=1;i<anchors.length;i++) {
        const [start,a]=anchors[i-1],[end,b]=anchors[i],ratio=(b/a)**(1/(end-start));
        assert.ok(b>a&&end>start&&ratio<1.2);
        for(let level=start;level<end;level++)
            assert.ok(Math.abs((legacyLevelInvestmentCost(level+1)/pacingPremium(level+1))/(legacyLevelInvestmentCost(level)/pacingPremium(level))-ratio)<1e-12);
        assert.equal(legacyLevelInvestmentCost(end),b*pacingPremium(end));
    }
    const last=anchors.at(-1)[0];
    assert.ok(Math.abs(legacyLevelInvestmentCost(last+1)/legacyLevelInvestmentCost(last)-DISCOVERY_PACING.postCollectionGrowth)<1e-12);
    const s=new CosmicSimulation();
    const quotes=[9,10,24,25].map(level=>s.upgradeCost('venus','fruit','level',level));
    assert.ok(quotes.every((cost,i)=>!i||cost>=quotes[i-1]));
    for(const level of [10,25,50,75,100])assert.ok(levelInvestmentCost(level)/levelInvestmentCost(level-1)<1.02);
});

test('bulk and MAX quotes pay the exact rounded prices across product and milestone boundaries',()=>{
    for(const amount of [1,10,100,'max']) {
        const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=49;
        const budget=Array.from({length:27},(_,i)=>s.upgradeCost('venus','fruit','level',49+i)).reduce((a,b)=>a+b,0);
        s.money=amount==='max'?budget:1e10;
        const quote=s.quote('venus','fruit','level',amount);
        const expected=Array.from({length:quote.count},(_,i)=>s.upgradeCost('venus','fruit','level',49+i)).reduce((a,b)=>a+b,0);
        assert.equal(quote.cost,expected);
        if(amount==='max')assert.equal(quote.count,27);
        const money=s.money;assert.equal(s.buyUpgrade('venus','fruit','level',amount),true);
        assert.equal(s.money,money-expected);
        assert.equal(s.planets.venus.departments.fruit.value,quote.nextLevel);
    }
});

test('save reload keeps exponential quotes, paid logistics, product records and stored goods',()=>{
    const a=new CosmicSimulation();a.money=1e12;a.buyUpgrade('venus','fruit','level',100);
    a.buyPackaging('venus');a.advance(4);
    const saved=captureCosmicSave(a,10000),b=new CosmicSimulation();restoreCosmicSave(b,saved,saved.savedAt);
    assert.deepEqual(b.capture(),a.capture());
    assert.deepEqual(b.quote('venus','fruit','level',10),a.quote('venus','fruit','level',10));
    let cost=0;for(let i=0;i<10;i++) {
        b.money=1e200;const next=b.packagingOffer('venus');
        if(next.max)break;
        assert.ok(next.cost>cost);cost=next.cost;b.buyPackaging('venus');
    }
});
