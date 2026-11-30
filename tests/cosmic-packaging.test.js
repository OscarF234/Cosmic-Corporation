import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {PACKAGING,packagingMax,packagingBenefits} from '../src/cosmic/packaging.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {holdToRepeat} from '../src/game/ui/holdToRepeat.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(1e-8,Math.abs(b)*1e-12),`${a} != ${b}`);

test('ten logistics purchases apply the quoted production, fleet, capacity and travel benefits exactly once',()=>{
    const s=new CosmicSimulation();s.money=1e200;
    for(let level=0;level<packagingMax;level++) {
        const offer=s.packagingOffer('venus'),cash=s.money,price=s.product('venus','fruit').price,permanent=s.bonuses().value;
        assert.equal(offer.level,level);assert.equal(offer.nextLevel,level+1);
        assert.ok(offer.after.rate>=offer.before.rate&&offer.after.capacity>offer.before.capacity);
        assert.ok(offer.after.seconds<=offer.before.seconds);
        assert.equal(s.buyPackaging('venus'),true);assert.equal(s.money,cash-offer.cost);
        near(s.rate('venus','fruit'),offer.after.rate);assert.deepEqual(s.transport('venus'),Object.fromEntries(Object.entries(offer.after).filter(([key])=>!['rate','efficiency'].includes(key))));
        near(s.product('venus','fruit').price,price*s.bonuses().value/permanent);
        assert.equal(s.planets.venus.ships.length,offer.after.ships);
        const state=s.capture();s.packagingOffer('venus');s.packagingOffer('venus');assert.deepEqual(s.capture(),state);
    }
    const state=s.capture();assert.equal(s.packagingOffer('venus').max,true);
    assert.equal(s.buyPackaging('venus'),false);assert.deepEqual(s.capture(),state);
});

test('a milestone cannot overspend or add partial benefits and locked worlds cannot purchase',()=>{
    const s=new CosmicSimulation(),offer=s.packagingOffer('venus');s.money=offer.cost-1;
    const before=s.capture();assert.equal(s.buyPackaging('venus'),false);assert.deepEqual(s.capture(),before);
    s.money=offer.cost;assert.equal(s.buyPackaging('venus'),true);assert.equal(s.money,0);
    assert.equal(s.buyPackaging('aurora'),false);
});

test('logistics investment quotes stay fixed while product levels and temporary income change',()=>{
    const s=new CosmicSimulation(),cost=s.packagingOffer('venus').cost;
    s.planets.venus.departments.fruit.value=1000;
    s.boosts.inventory.market=1;s.activateBoost('market','venus');
    assert.equal(s.packagingOffer('venus').cost,cost,'Saving toward a milestone never moves its price');
    s.money=cost;assert.equal(s.buyPackaging('venus'),true);
    assert.ok(s.packagingOffer('venus').cost>cost*100,'The next milestone targets a substantially later industry');
});

test('old saves preserve paid efficiency and ships; only new logistics factors apply',()=>{
    const a=new CosmicSimulation();a.money=1e25;a.buyUpgrade('venus','fruit','efficiency',10);a.buyUpgrade('venus',null,'fleet');
    const save=captureCosmicSave(a,10000);for(const p of Object.values(save.state.planets))delete p.packaging;
    const b=new CosmicSimulation();restoreCosmicSave(b,save,save.savedAt);
    assert.equal(b.planets.venus.packaging,undefined);assert.equal(b.planets.venus.transport,2);assert.equal(b.planets.venus.departments.fruit.speed,11);
    const rate=b.rate('venus','fruit'),capacity=b.transport('venus').capacity;
    const offer=b.packagingOffer('venus');assert.equal(offer.after.efficiency,11);assert.equal(offer.after.ships,2);
    assert.equal(b.buyPackaging('venus'),true);near(b.rate('venus','fruit'),rate*packagingBenefits(1).production);
    near(b.transport('venus').capacity,capacity*packagingBenefits(1).capacity);
    const roundTrip=captureCosmicSave(b),c=new CosmicSimulation();restoreCosmicSave(c,roundTrip,roundTrip.savedAt);
    assert.deepEqual(c.capture(),b.capture());
    for(const bad of [-1,11,1.5,null]) {const invalid=structuredClone(roundTrip);invalid.state.planets.venus.packaging=bad;assert.throws(()=>validateCosmicSave(invalid));}
});

test('logistics preserve in-flight cargo and offline delivery equals live delivery',()=>{
    const a=new CosmicSimulation();a.money=1e8;a.advance(4);const cargo=structuredClone(a.cargo[0]);
    const cash=a.money,earned=a.stats.earned;assert.equal(a.report('venus').inTransitValue,cargo.value);
    assert.ok(a.report('venus').waitingValue>=0);a.buyPackaging('venus');assert.deepEqual(a.cargo[0],cargo);
    assert.equal(a.stats.earned,earned);assert.ok(a.money<cash,'Only the upgrade cost changes cash before delivery');
    a.drainEvents();a.advance(6);const delivered=a.drainEvents().filter(e=>e.kind==='delivery');
    assert.ok(delivered.some(e=>Math.abs(e.value-cargo.value)<1e-8));near(a.stats.earned,delivered.reduce((n,e)=>n+e.value,0));
    const save=captureCosmicSave(a,10000),b=new CosmicSimulation();a.advance(3600);restoreCosmicSave(b,save,save.savedAt+3600000);
    assert.deepEqual(b.capture(),a.capture());validateCosmicSave(captureCosmicSave(b));
});

test('holding real Cosmic levels accelerates, pays each exact quote, discovers products and stops on release or insufficient funds',t=>{
    t.mock.timers.enable({apis:['setTimeout','Date']});
    const previous=globalThis.document;globalThis.document=new EventTarget();
    const s=new CosmicSimulation(),button=new EventTarget();button.focus=()=>{};button.disabled=false;s.money=1e6;
    let spent=0,count=0;
    const hold=holdToRepeat(button,()=>{const q=s.quote('venus','fruit','value');if(!s.buyUpgrade('venus','fruit','value'))return false;spent+=q.cost;count++;return true;},PACKAGING.hold);
    t.after(()=>{hold.destroy();if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
    const event=(type,fields)=>Object.assign(new Event(type,{cancelable:true}),fields);
    const press=()=>button.dispatchEvent(event('pointerdown',{button:0,pointerId:1,isPrimary:true}));
    press();assert.equal(count,1);t.mock.timers.tick(299);assert.equal(count,1);
    for(let i=0;i<180;i++)t.mock.timers.tick(20);
    const early=count;for(let i=0;i<50;i++)t.mock.timers.tick(20);
    const late=count-early;assert.ok(late>=13&&late<=15,'Safe maximum stays around fourteen levels per second');
    assert.equal(s.money,1e6-spent);assert.equal(s.planets.venus.departments.fruit.value,count+1);assert.ok(s.discoveries.includes('fruit:banana'));
    document.dispatchEvent(event('pointerup',{pointerId:1}));const stopped=count;t.mock.timers.tick(1000);assert.equal(count,stopped);
    s.money=s.quote('venus','fruit','value').cost;press();assert.equal(s.money,0);t.mock.timers.tick(1000);const exhausted=count;
    s.money=100000;t.mock.timers.tick(1000);assert.equal(count,exhausted,'Income cannot resume an exhausted hold');
});
