import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { departmentById, planets, research } from '../src/cosmic/data.js';
import { progressionCatalog,unitValueAtLevel } from '../src/cosmic/progression.js';
import { ECONOMY,discoveryProfitFactor } from '../src/cosmic/economyConfig.js';
import { captureCosmicSave,restoreCosmicSave,validateCosmicSave } from '../src/cosmic/save.js';
import { ownWorld } from './helpers/cosmic-fixtures.js';
import { economyMoney,economyRate } from '../src/cosmic/economyFormat.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<=Math.max(1e-8,Math.abs(b)*1e-12),`${a} != ${b}`);

test('Banana requires earned delivery money rather than a prepaid discovery',()=>{
    const s=new CosmicSimulation(),startingMoney=s.money;
    while(s.buyUpgrade('venus','fruit','level')){}
    assert.equal(s.product('venus','fruit').name,'Apple');assert.equal(s.stats.earned,0);
    let spent=startingMoney-s.money;
    while(s.planets.venus.departments.fruit.value<10&&s.elapsed<120){s.advance(1);const before=s.money;while(s.planets.venus.departments.fruit.value<10&&s.buyUpgrade('venus','fruit','level')){}spent+=before-s.money;}
    assert.equal(s.product('venus','fruit').name,'Banana');assert.equal(s.planets.venus.departments.fruit.value,10);
    near(startingMoney+s.stats.earned-s.money,spent);assert.ok(s.elapsed>=60);
    assert.equal(s.discoveries.filter(id=>id==='fruit:banana').length,1);
});

test('discovery profit is a separate factor in addition to regular product growth',()=>{
    const s=new CosmicSimulation(),before=s.product('venus','fruit',9),after=s.product('venus','fruit',10);
    assert.equal(before.discoveryProfitMultiplier,1);assert.equal(after.discoveryProfitMultiplier,3);
    const regular=unitValueAtLevel(10,departmentById.fruit.catalog);
    near(after.baseProductValue,regular.price);near(after.saleBeforeDiscoveryProfit,regular.price);
    near(after.price,regular.price*3);near(after.price/before.price,ECONOMY.discoveryValue.firstFactor*ECONOMY.discoveryProfit.factor);
    assert.equal(before.baseUnitValue,after.baseUnitValue);
});
test('integer product rewards multiply once and fractional or overflowing overrides are rejected',()=>{
    const catalog=progressionCatalog([
        {id:'one',name:'One'},{id:'two',name:'Two',profitMultiplier:3},{id:'three',name:'Three',profitMultiplier:4}
    ]);
    assert.deepEqual(catalog.map(p=>p.profitBonus),[0,2,3]);
    assert.deepEqual(catalog.map(p=>p.profitMultiplier),[1,3,4]);
    assert.deepEqual(catalog.map(p=>p.discoveryProfitMultiplier),[1,3,12]);
    assert.ok(catalog[2].multiplier!==12);
    for(const factor of [0,-1,2.5,NaN,Infinity])assert.throws(()=>progressionCatalog([{id:'one'},{id:'two',profitMultiplier:factor}]));
    near(progressionCatalog([{id:'one'},{id:'two',profitMultiplier:1e100},{id:'three',profitMultiplier:1e100}])[2].discoveryProfitMultiplier,1e200);
    assert.throws(()=>progressionCatalog([{id:'one'},{id:'two',profitMultiplier:Number.MAX_VALUE},{id:'three',profitMultiplier:Number.MAX_VALUE}]));
});
test('bulk upgrades cross several discoveries without double paying their multipliers',()=>{
    const s=new CosmicSimulation();s.money=1e30;s.buyUpgrade('venus','fruit','level',100);
    const event=s.drainEvents().find(e=>e.kind==='product');
    const expected=[1,2,3,4,5].reduce((value,index)=>value*discoveryProfitFactor(index),1);
    assert.equal(event.newProducts.length,5);near(event.discoveryReward.profitGain,expected);
    near(s.product('venus','fruit').discoveryProfitMultiplier,expected);
    const savedPrice=s.product('venus','fruit').price;
    s.evaluateQuests();s.evaluateQuests();assert.equal(s.product('venus','fruit').price,savedPrice);
    s.buyUpgrade('venus','fruit','level');near(s.product('venus','fruit').discoveryProfitMultiplier,expected);
});
test('level milestones and extra discovery profit are independent rewards',()=>{
    const s=new CosmicSimulation(),p=s.product('venus','fruit',50),raw=unitValueAtLevel(50,departmentById.fruit.catalog);
    const expected=[1,2,3].reduce((value,index)=>value*discoveryProfitFactor(index),1);
    assert.equal(p.milestoneMultiplier,2);near(p.discoveryProfitMultiplier,expected);
    near(p.price,raw.price*2*expected);
    const reward=s.discoveryReward('venus','fruit',50,49);
    assert.equal(reward.profitGain,3);assert.equal(reward.milestoneGain,2);
});

test('every department has larger integer discovery boosts that increase in controlled ten-unlock tiers',()=>{
    for(const {catalog} of Object.values(departmentById)) {
        assert.equal(catalog[0].profitMultiplier,1);let stack=1;
        for(let index=1;index<catalog.length;index++) {
            assert.ok(catalog[index].profitBonus>=catalog[index-1].profitBonus);
            assert.ok(Number.isInteger(catalog[index].profitBonus));
            assert.ok(Number.isInteger(catalog[index].profitMultiplier));assert.ok(catalog[index].profitMultiplier>=3);
            near(catalog[index].profitMultiplier,catalog[index].discoveryProfitMultiplier/catalog[index-1].discoveryProfitMultiplier);
            stack*=catalog[index].profitMultiplier;
            near(catalog[index].discoveryProfitMultiplier,stack);
        }
        assert.equal(catalog[10].profitMultiplier,3);assert.equal(catalog[11].profitMultiplier,4);
        assert.equal(catalog[20].profitMultiplier,4);assert.equal(catalog[21].profitMultiplier,5);
        assert.equal(catalog[31].profitMultiplier,6);assert.equal(catalog[41].profitMultiplier,7);
        assert.ok(catalog[49].discoveryProfitMultiplier<1e35,'Tiered factors avoid a new factorial curve');
    }
    assert.ok(discoveryProfitFactor(60)>discoveryProfitFactor(49),'The formula has no arbitrary multiplier cap');
});

test('all actual single-discovery previews use exact integers even at high cumulative bonuses',()=>{
    const s=new CosmicSimulation();
    for(const world of planets)for(const product of departmentById[world.department].catalog.slice(1)){
        const reward=s.discoveryReward(world.id,world.department,product.unlockLevel,product.unlockLevel-1);
        assert.equal(reward.profitGain,product.profitMultiplier);
        assert.ok(Number.isInteger(reward.profitGain));
    }
});

test('packing prices stay fixed while discovery levels change and successive milestones cost more',()=>{
    const s=new CosmicSimulation();s.money=1e200;
    let previous=0;
    for(let tier=0;tier<4;tier++){
        const expected=s.packagingOffer('venus').cost;assert.ok(expected>previous);previous=expected;
        s.planets.venus.departments.fruit.value+=100;
        assert.equal(s.packagingOffer('venus').cost,expected);
        assert.ok(s.buyPackaging('venus'));
    }
});
test('unlock revenue comparison holds production and shipping constant and is not actual receipts',()=>{
    const s=new CosmicSimulation();s.money=10000;s.planets.venus.departments.fruit.value=9;
    const expected=s.discoveryReward('venus','fruit',10);s.buyUpgrade('venus','fruit','level');
    const event=s.drainEvents().find(e=>e.kind==='product');assert.deepEqual(event.discoveryReward,expected);
    near(expected.beforeRevenue/expected.before.price,expected.afterRevenue/expected.after.price);
    near(expected.afterRevenue/expected.beforeRevenue,expected.totalSaleGain);
    assert.equal(s.report('venus').deliveredRate,0);assert.equal(s.stats.earned,0);
});
test('new manufacturing and deliveries apply profit once while old cargo keeps its price',()=>{
    const s=new CosmicSimulation();s.money=10000;s.advance(4);const old=structuredClone(s.cargo[0]);
    s.buyUpgrade('venus','fruit','level',10);assert.deepEqual(s.cargo[0],old);
    s.advance(6);near(s.stats.earned,old.value);
    s.advance(7);const batch=s.cargo[0],price=s.product('venus','fruit').price;
    // This load can include earlier Apple stock; each lot retains manufacture value.
    const banana=batch.items.find(item=>item.productId==='banana');assert.ok(banana);
    near(banana.value/banana.quantity,price);
    const before=s.stats.earned,value=batch.value;s.advance(s.transport('venus').seconds);
    near(s.stats.earned-before,value);
});
test('current saves reconstruct the bonus from product levels and offline matches live earnings',()=>{
    const a=new CosmicSimulation();a.money=10000;a.buyUpgrade('venus','fruit','level',100);a.advance(4.25);
    const save=captureCosmicSave(a,10000),b=new CosmicSimulation();
    assert.equal(save.state.planets.venus.departments.fruit.discoveryProfitMultiplier,undefined);
    restoreCosmicSave(b,save,save.savedAt);assert.deepEqual(b.capture(),a.capture());
    near(b.product('venus','fruit').price,a.product('venus','fruit').price);
    a.advance(1800);restoreCosmicSave(b,save,save.savedAt+1800000);assert.deepEqual(a.capture(),b.capture());
    validateCosmicSave(captureCosmicSave(b));
});
test('prestige rediscovery restores the progression bonus without new lifetime discovery rewards',()=>{
    const s=new CosmicSimulation();s.money=1e60;for(const p of planets.slice(0,9))ownWorld(s,p.id);
    s.researched=research.filter(r=>!r.galaxy).map(r=>r.id);s.buyUpgrade('venus','fruit','level',10);
    const discoveries=[...s.discoveries];s.stats.earned=s.stats.runEarned=ECONOMY.prestige.minimumEarned;
    assert.equal(s.prestige(),false);s.planets.venus.departments.fruit.value=1;s.runDiscoveries=['fruit:apple'];s.drainEvents();assert.equal(s.product('venus','fruit').discoveryProfitMultiplier,1);
    s.money=10000;s.buyUpgrade('venus','fruit','level',10);
    const event=s.drainEvents().find(e=>e.kind==='product');assert.equal(event.firstTime,false);
    assert.equal(s.product('venus','fruit').discoveryProfitMultiplier,3);assert.deepEqual(s.discoveries,discoveries);
    validateCosmicSave(captureCosmicSave(s));
});
test('primary money formatting keeps cents and bounded readable cosmic numbers',()=>{
    assert.equal(economyMoney(.75),'$0.75');assert.equal(economyMoney(25),'$25');assert.equal(economyRate(.6),'$0.60/s');
    assert.equal(economyMoney(123456),'$123.46K');assert.equal(economyMoney(999999),'$1M');
    assert.ok(economyMoney(1e60).length<15);assert.ok(economyMoney(1e60).includes('e60'));
});
