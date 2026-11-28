import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, departments, research, RULES } from '../src/cosmic/data.js';
import { ownWorld, ownDepartment } from './helpers/cosmic-fixtures.js';
import { PROGRESSION } from '../src/cosmic/progression.js';
import { captureCosmicSave, restoreCosmicSave, validateCosmicSave, createCosmicStore, migrateLegacy, SAVE_KEY, LEGACY_KEY } from '../src/cosmic/save.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { captureSave } from '../src/game/simulation/saveGame.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<=Math.max(1e-6,Math.abs(b)*1e-10),`${a} != ${b}`);
const rich=()=>{const s=new CosmicSimulation();s.money=1e30;return s;};
const inventory=s=>Object.values(s.planets).flatMap(p=>Object.values(p.departments).flatMap(d=>d.stock));
const completeResearch=s=>{for(const tech of research.filter(t=>!t.galaxy)){assert.equal(s.buyResearch(tech.id),true,tech.id);}};

test('new corporation starts with Earth HQ and one Venus department; 450 named products include the original 350',()=>{
    const s=new CosmicSimulation();assert.equal(s.money,25);assert.equal(s.planets.venus.owned,true);
    assert.equal(s.planets.venus.departments.fruit.value,1);assert.equal(s.product('venus','fruit').name,'Apple');
    assert.equal(Object.values(s.planets).filter(p=>p.owned).length,1);
    assert.equal(departments.reduce((n,d)=>n+d.catalog.length,0),450);
    assert.ok(departments.find(d=>d.type==='meat').catalog.some(p=>p.name==='Bigfoot Bites'));
});
test('manufacture and departure earn no cash; only an actual arrival pays',()=>{
    const s=new CosmicSimulation();s.advance(3);near(s.report('venus').waiting,2.1);assert.equal(s.money,25);
    s.advance(1);assert.equal(s.cargo.length,1);near(s.cargo[0].quantity,2.8);assert.equal(s.money,25);
    s.advance(5);assert.equal(s.money,25);s.advance(1);near(s.money,27.1);near(s.stats.earned,2.1);
    assert.ok(s.drainEvents().some(e=>e.kind==='delivery'&&Math.abs(e.value-2.1)<1e-8));
});
test('fractional production, FIFO inventory, cargo and receipts conserve quantities and value',()=>{
    const s=rich();ownDepartment(s,'venus','bakery');s.buyUpgrade('venus','fruit','speed',10);s.advance(313);
    const stock=inventory(s),pending=s.cargo;
    near(s.stats.produced,s.stats.delivered+stock.reduce((n,l)=>n+l.quantity,0)+pending.reduce((n,c)=>n+c.quantity,0));
    near(s.stats.shipped,s.stats.delivered+pending.reduce((n,c)=>n+c.quantity,0));
    assert.ok(stock.every(l=>l.quantity>=0&&l.value>=0));assert.ok(pending.every(c=>c.quantity<=s.transport(c.planetId).capacity+1e-6));
});
test('existing cargo and inventory keep their manufactured value after product upgrades',()=>{
    const s=rich();s.advance(4);const oldBatch=structuredClone(s.cargo[0]);
    s.buyUpgrade('venus','fruit','value',10);s.advance(6);
    assert.equal(s.stats.earned,oldBatch.value);assert.equal(oldBatch.items[0].productId,'apple');
    assert.ok(s.cargo.some(c=>c.items.some(i=>i.productId!=='apple')));
});
test('steady projected exports match capacity allocation for unequal production rates',()=>{
    const s=rich();ownDepartment(s,'venus','bakery');ownDepartment(s,'venus','clothing');
    s.buyUpgrade('venus','fruit','speed',10);s.buyUpgrade('venus','bakery','value',10);
    s.advance(360);near(s.report('venus').deliveredRate,s.projected('venus'));assert.ok(s.report('venus').waiting>0);
    const before=s.projected('venus');s.buyUpgrade('venus','fruit','transport',1);assert.ok(s.projected('venus')>before);
});
test('every active department gets cargo capacity under a severe bottleneck',()=>{
    const s=rich();ownDepartment(s,'venus','bakery');ownDepartment(s,'venus','clothing');
    for(const id of ['fruit','bakery','clothing'])s.buyUpgrade('venus',id,'speed',10);
    s.advance(40);assert.deepEqual(new Set(s.cargo[0].items.map(i=>i.department)),new Set(['fruit','bakery','clothing']));
});
test('simulation has no selected-planet dependency; all owned worlds continue producing',()=>{
    const s=rich();ownWorld(s,'mars');ownWorld(s,'europa');s.advance(90);
    for(const p of ['venus','mars','europa'])assert.ok(s.report(p).deliveredRate>0,p);
});
test('fixed and irregular elapsed-time chunks produce identical outcomes',()=>{
    const a=new CosmicSimulation(),b=new CosmicSimulation();a.advance(120.75);
    for(let i=0;i<483;i++)b.advance(.25);
    assert.deepEqual(b.capture(),a.capture());
    const c=new CosmicSimulation();for(let i=0;i<12075;i++)c.advance(.01);
    near(c.money,a.money);near(c.fraction,a.fraction);assert.deepEqual(c.cargo,a.cargo);
});
test('invalid elapsed time does not mutate the economy',()=>{
    const s=new CosmicSimulation(),before=s.capture();for(const n of [NaN,Infinity,-1,0])s.advance(n);assert.deepEqual(s.capture(),before);
});
test('offline production plans remain identical to individual ticks across upgrades and research',()=>{
    const a=rich(),b=rich();
    for(const s of [a,b]){ownDepartment(s,'venus','bakery');s.buyUpgrade('venus','fruit','speed',10);s.buyResearch('production');ownWorld(s,'mars');}
    a.advance(7200);for(let i=0;i<7200;i++)b.tick();assert.deepEqual(a.capture(),b.capture());
    for(const s of [a,b]){s.buyUpgrade('venus','fruit','value',10);s.buyResearch('capacity');}
    a.advance(120);for(let i=0;i<120;i++)b.tick();assert.deepEqual(a.capture(),b.capture());
});
test('bulk purchases are atomic; Max buys exactly the affordable levels',()=>{
    const s=new CosmicSimulation(),before=s.capture();assert.equal(s.buyUpgrade('venus','fruit','value',10),false);assert.deepEqual(s.capture(),before);
    s.money=100;const q=s.quote('venus','fruit','value','max');assert.ok(q.count>0);
    s.buyUpgrade('venus','fruit','value','max');assert.equal(s.planets.venus.departments.fruit.value,1+q.count);near(s.money,100-q.cost);
    assert.equal(s.buyUpgrade('venus','fruit','value'),false);
});
test('bulk product discovery remembers intermediate products and emits one latest reveal',()=>{
    const s=rich();s.buyUpgrade('venus','fruit','value',10);const e=s.drainEvents().filter(e=>e.kind==='product');
    assert.equal(e.length,1);assert.equal(e[0].product.name,'Banana');
    assert.deepEqual(s.discoveries,['fruit:apple','fruit:banana']);
});
test('upgrade preview matches the purchased result and levels remain bounded',()=>{
    const s=rich();for(const kind of ['value','speed','transport']){
        const offer=s.upgradeOffer('venus','fruit',kind,10);s.buyUpgrade('venus','fruit',kind,10);near(s.projected('venus'),offer.projectedAfter);
    }
    s.buyUpgrade('venus','fruit','speed','max');assert.equal(s.planets.venus.departments.fruit.speed,RULES.maxSpeed);
    assert.equal(s.buyUpgrade('venus','fruit','speed'),false);
});
test('research prerequisites and planet requirements gate Curvature; unlocking it resets nothing',()=>{
    const s=rich();assert.equal(s.buyResearch('curvature'),false);assert.equal(s.buyPlanet('aurora'),false);
    ownWorld(s,'mars');ownWorld(s,'europa');s.buyUpgrade('venus','fruit','value',10);s.advance(11);
    for(const id of ['production','materials','capacity','drives','charter','catalog','infrastructure'])assert.equal(s.buyResearch(id),true);
    const before=s.capture();assert.equal(s.buyResearch('curvature'),true);assert.equal(s.researched.at(-1),'curvature');
    assert.deepEqual(s.planets,before.planets);assert.deepEqual(s.cargo,before.cargo);assert.equal(s.galaxy,0);
    assert.equal(s.canAccess('aurora'),true);ownWorld(s,'aurora');assert.equal(s.buyResearch('curvature'),false);
});
test('research bonuses apply once; exotic matter requires a later galaxy',()=>{
    const s=rich(),base=s.rate('venus','fruit');s.buyResearch('production');near(s.rate('venus','fruit'),base*1.3);
    assert.equal(s.buyResearch('production'),false);assert.equal(s.buyResearch('exotic'),false);
});
test('galaxy prestige has explicit gates, resets temporary progression, retains knowledge and awards charters',()=>{
    const s=rich();assert.equal(s.prestige(),false);ownWorld(s,'mars');ownWorld(s,'europa');completeResearch(s);
    for(const p of planets)ownWorld(s,p.id);s.buyUpgrade('venus','fruit','value',10);s.advance(20);s.stats.runEarned=PROGRESSION.prestigeMinEarned;s.stats.earned=PROGRESSION.prestigeMinEarned;
    const kept=[...s.researched],discoveries=[...s.discoveries];assert.equal(s.prestige(),true);
    assert.equal(s.galaxy,1);assert.equal(s.charters,3);assert.equal(s.money,25);assert.equal(s.cargo.length,0);
    assert.deepEqual(s.researched,kept);assert.deepEqual(s.discoveries,discoveries);assert.equal(s.stats.runEarned,0);
    assert.equal(Object.values(s.planets).filter(p=>p.owned).length,1);assert.equal(s.planets.venus.departments.fruit.value,1);
    assert.ok(s.canAccess('aurora'));assert.ok(s.buyResearch('exotic')===false,'Knowledge gate met, but cash is reset');
    validateCosmicSave(captureCosmicSave(s));
});
test('save/load preserves in-flight shipments without duplicate payments',()=>{
    const a=new CosmicSimulation();a.advance(4.25);const file=captureCosmicSave(a,10000),b=new CosmicSimulation();
    restoreCosmicSave(b,file,10000);assert.deepEqual(b.capture(),a.capture());a.advance(120);b.advance(120);assert.deepEqual(b.capture(),a.capture());
});
test('offline progress is identical to live simulation and emits no replayed effects',()=>{
    const a=new CosmicSimulation();a.advance(4.5);const file=captureCosmicSave(a,100000),b=new CosmicSimulation();
    a.advance(3600.5);const receipt=restoreCosmicSave(b,file,3700500);assert.deepEqual(b.capture(),a.capture());near(receipt.earned,b.stats.earned);assert.deepEqual(b.drainEvents(),[]);
});
test('offline time is capped at eight hours and a backward clock never awards money',()=>{
    const file=captureCosmicSave(new CosmicSimulation(),100000),b=new CosmicSimulation();
    assert.equal(restoreCosmicSave(b,file,0).seconds,0);assert.equal(b.money,25);
    const report=restoreCosmicSave(b,file,100000+86400000);assert.equal(report.seconds,28800);assert.equal(report.capped,true);
    const a=new CosmicSimulation();a.advance(28800);assert.deepEqual(b.capture(),a.capture());
});
test('save validation rejects corrupt cash, levels, catalog entries, cargo totals and missing prerequisites',()=>{
    const s=new CosmicSimulation();s.advance(4);const file=captureCosmicSave(s);
    for(const mutate of [d=>d.money=-1,d=>d.money=Infinity,d=>d.fraction=1,d=>d.planets.venus.departments.fruit.value=1e9,d=>d.discoveries.push('fruit:not-real'),d=>d.cargo[0].value++,d=>d.researched.push('curvature')]){
        const bad=structuredClone(file);mutate(bad.state);assert.throws(()=>validateCosmicSave(bad));
    }
});
test('restoring validated saves cannot overwrite simulation methods with extra properties',()=>{
    const file=captureCosmicSave(new CosmicSimulation());file.state.advance='untrusted';const s=new CosmicSimulation();restoreCosmicSave(s,file,file.savedAt);assert.equal(typeof s.advance,'function');
});
test('new save storage is independent from the earlier IdleEmpire save',()=>{
    const values=new Map([[LEGACY_KEY,'{"original":true}']]),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
    const store=createCosmicStore(storage);store.write(new CosmicSimulation());assert.ok(values.has(SAVE_KEY));assert.equal(values.get(LEGACY_KEY),'{"original":true}');assert.equal(store.load().game,'cosmic-corporation');
});
test('explicit legacy import retains money, department product levels and original data',async()=>{
    const old=new BusinessSimulation(site,createWarehouseLayout(site.warehouse.width,site.warehouse.height));old.money=1e6;
    old.buildStall();for(let i=0;i<9;i++)old.buyUpgrade('product',0);
    const data=captureSave(old),original=JSON.stringify(data),s=await migrateLegacy(data);
    assert.equal(s.money,old.money);assert.equal(s.planets.venus.departments.fruit.value,25);assert.equal(s.planets.mars.owned,true);
    assert.equal(s.product('venus','fruit').name,old.getProduct(0).name);assert.equal(JSON.stringify(data),original);
    validateCosmicSave(captureCosmicSave(s));
});
