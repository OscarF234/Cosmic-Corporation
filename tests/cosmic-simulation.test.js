import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, departments, research, RULES } from '../src/cosmic/data.js';
import { ECONOMY } from '../src/cosmic/economyConfig.js';
import { ownWorld } from './helpers/cosmic-fixtures.js';
import { captureCosmicSave, restoreCosmicSave, validateCosmicSave, createCosmicStore, migrateLegacy, SAVE_KEY, LEGACY_KEY } from '../src/cosmic/save.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { captureSave } from '../src/game/simulation/saveGame.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<=Math.max(1e-6,Math.abs(b)*1e-10),`${a} != ${b}`);
const rich=()=>{const s=new CosmicSimulation();s.money=1e60;return s;};
const stock=s=>Object.values(s.planets).flatMap(p=>Object.values(p.departments).flatMap(d=>d.stock));
const completeResearch=s=>{for(const tech of research.filter(t=>!t.galaxy))assert.equal(s.buyResearch(tech.id),true,tech.id);};

test('Earth HQ and exactly one owned industry start a 30-planet, 1500-product corporation',()=>{
    const s=new CosmicSimulation();assert.equal(s.money,25);assert.equal(s.product('venus','fruit').name,'Apple');
    assert.equal(Object.values(s.planets).filter(p=>p.owned).length,1);
    assert.equal(departments.length,30);assert.equal(planets.length,30);
    assert.ok(planets.every(p=>p.departments.length===1));
    assert.equal(new Set(planets.map(p=>p.department)).size,30);
    assert.equal(departments.reduce((n,d)=>n+d.catalog.length,0),1500);
    assert.equal(s.planets.venus.ships.length,1);
});
test('manufacture/departure earn nothing; outbound delivery pays exactly once and starts the return',()=>{
    const s=new CosmicSimulation();s.advance(3);near(s.report('venus').waiting,2.4);assert.equal(s.money,25);
    s.advance(1);const ship=s.planets.venus.ships[0];assert.equal(ship.state,'outbound');near(ship.quantity,3.2);
    const value=ship.value;s.advance(s.transport('venus').seconds-1);assert.equal(s.money,25);
    s.advance(1);near(s.money,25+value);assert.equal(ship.state,'returning');assert.equal(ship.quantity,0);assert.deepEqual(ship.items,[]);
    const earned=s.stats.earned;s.advance(s.transport('venus').returnSeconds);assert.equal(ship.state,'loading');near(s.stats.earned,earned);
    s.advance(1);assert.equal(ship.state,'outbound');assert.ok(ship.quantity>3.2);
});
test('returning ships cannot collect stock or be manually redispatched',()=>{
    const s=new CosmicSimulation();s.advance(10);const ship=s.planets.venus.ships[0];assert.equal(ship.state,'returning');
    const before=s.report('venus').waiting;assert.equal(s.dispatch('venus',s.transport('venus'),ship),false);
    s.advance(3);assert.equal(ship.quantity,0);assert.ok(s.report('venus').waiting>before);assert.equal(ship.state,'returning');
});
test('a purchased ship operates independently while the first is returning',()=>{
    const s=rich();s.advance(10);const first=s.planets.venus.ships[0];s.buyUpgrade('venus',null,'fleet');
    const second=s.planets.venus.ships[1];assert.notEqual(first.id,second.id);s.advance(1);
    assert.equal(first.state,'returning');assert.equal(second.state,'outbound');assert.ok(second.items.length>0);
    assert.equal(first.quantity,0);assert.equal(s.planets.venus.transport,2);
});
test('manufactured goods retain their value across discoveries and research',()=>{
    const s=rich();s.advance(4);const original=structuredClone(s.cargo[0]),waiting=structuredClone(stock(s));
    s.buyUpgrade('venus','fruit','level',10);s.buyResearch('production');assert.deepEqual(s.cargo[0],original);assert.deepEqual(stock(s),waiting);
    s.advance(6);near(s.stats.earned,original.value);assert.equal(s.planets.venus.ships[0].state,'returning');
});
test('multiple planets and many ships conserve every manufactured unit and sale',()=>{
    const s=rich();for(const p of planets.slice(0,12)){ownWorld(s,p.id);s.buyUpgrade(p.id,p.department,'efficiency',10);s.buyUpgrade(p.id,null,'fleet',10);}
    s.advance(900);const pending=s.cargo;
    near(s.stats.produced,s.stats.delivered+stock(s).reduce((n,l)=>n+l.quantity,0)+pending.reduce((n,c)=>n+c.quantity,0));
    near(s.stats.shipped,s.stats.delivered+pending.reduce((n,c)=>n+c.quantity,0));
    assert.equal(new Set(Object.values(s.planets).flatMap(p=>p.ships.map(ship=>ship.id))).size,Object.values(s.planets).reduce((n,p)=>n+p.ships.length,0));
    assert.ok(pending.every(c=>c.quantity<=s.transport(c.planetId).capacity+1e-6));
    for(const p of planets.slice(0,12))assert.ok(s.planets[p.id].ships.some(ship=>ship.departedAt>4),p.id);
});
test('projected transport throughput reflects round trips and matches a long bottlenecked run',()=>{
    const s=rich();s.buyUpgrade('venus','fruit','efficiency',40);
    const before=s.projected('venus');s.advance(4000);
    const start=s.stats.earned;s.advance(1300);near((s.stats.earned-start)/1300,before);
    const offer=s.upgradeOffer('venus',null,'fleet');assert.ok(offer.projectedAfter>before);s.buyUpgrade('venus',null,'fleet');near(s.projected('venus'),offer.projectedAfter);
});
test('travel time derives from orbital route distance and research; orbit presentation cannot award money',()=>{
    const s=rich();for(const p of planets)assert.equal(s.transport(p.id).seconds,Math.ceil(p.routeDistance/ECONOMY.fleet.distancePerSecond));
    ownWorld(s,'mars');const before=s.transport('mars').seconds;s.researched=['capacity','drives'];assert.ok(s.transport('mars').seconds<before);
    assert.equal(s.planets.mars.ships.length,1);
});
test('fixed, irregular and single-tick offline chunks produce identical ship phases and earnings',()=>{
    const a=rich(),b=rich();for(const s of [a,b]){ownWorld(s,'aurora');s.buyUpgrade('venus',null,'fleet',1);s.buyUpgrade('venus','fruit','efficiency',10);}
    a.advance(7200.75);for(let i=0;i<28803;i++)b.advance(.25);assert.deepEqual(a.capture(),b.capture());
    const c=new CosmicSimulation();for(const n of [NaN,Infinity,-1,0]){const old=c.capture();c.advance(n);assert.deepEqual(c.capture(),old);}
});
test('bulk prices equal sequential prices across discoveries and milestones, and fixed bundles are atomic',()=>{
    for(const amount of [1,10,100]) {
        const a=rich(),b=rich();a.planets.venus.departments.fruit.value=45;b.planets.venus.departments.fruit.value=45;
        const q=a.quote('venus','fruit','level',amount),before=a.money;
        assert.equal(a.buyUpgrade('venus','fruit','level',amount),true);
        let cost=0;for(let i=0;i<amount;i++){cost+=b.quote('venus','fruit','level').cost;b.buyUpgrade('venus','fruit','level');}
        assert.equal(q.cost,cost);assert.equal(a.planets.venus.departments.fruit.value,b.planets.venus.departments.fruit.value);
        assert.deepEqual(a.discoveries,b.discoveries);
    }
    const s=new CosmicSimulation(),old=s.capture();assert.equal(s.buyUpgrade('venus','fruit','level',10),false);assert.deepEqual(s.capture(),old);
});
test('MAX buys exactly affordable levels including a precise-budget boundary',()=>{
    for(const budget of [0,3,30,100,1000]) {
        const s=new CosmicSimulation();s.money=budget;const q=s.quote('venus','fruit','level','max');
        assert.equal(s.buyUpgrade('venus','fruit','level','max'),q.count>0);near(s.money,budget-q.cost);
        assert.equal(s.planets.venus.departments.fruit.value,1+q.count);assert.equal(s.quote('venus','fruit','level').canBuy,false);
    }
    const s=new CosmicSimulation(),q=s.quote('venus','fruit','level',10);s.money=q.cost;
    assert.equal(s.quote('venus','fruit','level','max').count,10);
});
test('bulk discoveries keep intermediate names and distinguish first discovery from rediscovery',()=>{
    const s=rich();s.buyUpgrade('venus','fruit','level',100);const e=s.drainEvents().filter(e=>e.kind==='product');
    assert.equal(e.length,1);assert.ok(e[0].newProducts.length>3);assert.ok(e[0].newProducts.every(p=>p.firstTime));
    const lifetime=[...s.discoveries];s.planets.venus.departments.fruit.value=1;s.runDiscoveries=['fruit:apple'];
    s.buyUpgrade('venus','fruit','level',100);const again=s.drainEvents().find(e=>e.kind==='product');
    assert.equal(again.firstTime,false);assert.ok(again.newProducts.every(p=>!p.firstTime));assert.deepEqual(s.discoveries,lifetime);
});
test('only three upgrade types can be purchased and previews match results',()=>{
    const s=rich();assert.equal(s.buyUpgrade('venus',null,'engine'),false);
    for(const kind of ['level','efficiency','fleet']) {
        const offer=s.upgradeOffer('venus','fruit',kind,10);s.buyUpgrade('venus','fruit',kind,10);near(s.projected('venus'),offer.projectedAfter);
    }
    s.buyUpgrade('venus','fruit','efficiency','max');assert.equal(s.planets.venus.departments.fruit.speed,RULES.maxSpeed);
    assert.equal(s.buyUpgrade('venus','fruit','efficiency'),false);
});
test('research follows its branches, is applied once, and preserves cargo and levels',()=>{
    const s=rich();for(const p of planets.slice(0,9))ownWorld(s,p.id);assert.equal(s.buyResearch('curvature'),false);s.advance(4);
    const planet=structuredClone(s.planets.venus),cargo=structuredClone(s.cargo);completeResearch(s);
    assert.deepEqual(s.planets.venus,planet);assert.deepEqual(s.cargo,cargo);assert.equal(s.buyResearch('production'),false);assert.equal(s.canAccess('mars'),true);
});
test('automatic quests award permanent progression once, including across save and prestige',()=>{
    const s=rich();s.buyUpgrade('venus','fruit','level',10);assert.ok(s.researchPoints>0);
    const claims=[...s.questClaims],points=s.researchPoints;s.evaluateQuests();assert.deepEqual(s.questClaims,claims);assert.equal(s.researchPoints,points);
    const offer=s.researchOffer('production');assert.ok(offer.cost<offer.baseCost);s.buyResearch('production');assert.equal(s.researchPoints,points-offer.points+3);
    s.buyUpgrade('venus',null,'fleet');assert.equal(s.permanentIncome,1);
    const saved=captureCosmicSave(s,10000),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,saved.savedAt);
    copy.evaluateQuests();assert.deepEqual(copy.capture(),s.capture());
});
test('prestige resets its run but retains lifetime discoveries, quests, research and strong permanent benefits',()=>{
    const s=rich();for(const p of planets.slice(0,9))ownWorld(s,p.id);completeResearch(s);s.buyUpgrade('venus','fruit','level',100);
    assert.equal(s.prestige(),false);s.stats.runEarned=ECONOMY.prestige.minimumEarned;s.stats.earned=s.stats.runEarned;
    const kept=[...s.researched],discoveries=[...s.discoveries],claims=[...s.questClaims],base=s.bonuses().value,offer=s.prestigeOffer();
    assert.equal(s.prestige(),true);assert.equal(s.charters,offer.reward);assert.equal(s.galaxy,1);assert.equal(s.money,25);assert.equal(s.cargo.length,0);
    assert.deepEqual(s.researched,kept);assert.deepEqual(s.discoveries,discoveries);assert.deepEqual(s.runDiscoveries,['fruit:apple']);
    assert.ok(claims.every(id=>s.questClaims.includes(id)));assert.ok(s.bonuses().value>=base*(1+offer.reward*ECONOMY.prestige.incomePerCharter));assert.equal(s.stats.runEarned,0);
    assert.equal(Object.values(s.planets).filter(p=>p.owned).length,1);assert.equal(s.planets.venus.departments.fruit.value,1);
    validateCosmicSave(captureCosmicSave(s));
});
test('save/load retains ships in every phase with no duplicated earnings or offline rewards',()=>{
    for(const elapsed of [2,4,10,16,17]) {
        const a=new CosmicSimulation();a.advance(elapsed+.25);const file=captureCosmicSave(a,10000),b=new CosmicSimulation();
        restoreCosmicSave(b,file,10000);assert.deepEqual(b.capture(),a.capture());a.advance(300);b.advance(300);assert.deepEqual(b.capture(),a.capture());
    }
});
test('offline production is identical to live simulation, capped at a full day, and rejects backward clocks',()=>{
    const a=new CosmicSimulation();a.advance(4.5);const file=captureCosmicSave(a,100000),b=new CosmicSimulation();
    a.advance(3600.5);const receipt=restoreCosmicSave(b,file,3700500);assert.deepEqual(b.capture(),a.capture());near(receipt.earned,b.stats.earned);assert.deepEqual(b.drainEvents(),[]);
    const fresh=captureCosmicSave(new CosmicSimulation(),100000),c=new CosmicSimulation();assert.equal(restoreCosmicSave(c,fresh,0).seconds,0);assert.equal(c.money,25);
    const report=restoreCosmicSave(c,fresh,100000+2*86400000);assert.equal(report.seconds,86400);assert.equal(report.capped,true);
    const d=new CosmicSimulation();d.advance(86400);assert.deepEqual(c.capture(),d.capture());
});
test('current save validator rejects corruption, duplicate ship IDs and cargo on returning ships',()=>{
    const s=new CosmicSimulation();s.advance(4);const file=captureCosmicSave(s);
    for(const mutate of [d=>d.money=-1,d=>d.money=Infinity,d=>d.fraction=1,d=>d.planets.venus.departments.fruit.value=1e9,
        d=>d.discoveries.push('fruit:not-real'),d=>d.planets.venus.ships[0].value++,d=>d.researched.push('curvature'),
        d=>d.planets.venus.ships.push(structuredClone(d.planets.venus.ships[0])),d=>d.planets.venus.ships[0].state='returning',d=>d.researchPoints=100]) {
        const bad=structuredClone(file);mutate(bad.state);assert.throws(()=>validateCosmicSave(bad));
    }
});
test('extra save properties cannot overwrite simulation methods; backups remain independent from archived game',()=>{
    const file=captureCosmicSave(new CosmicSimulation());file.state.advance='untrusted';const s=new CosmicSimulation();restoreCosmicSave(s,file,file.savedAt);assert.equal(typeof s.advance,'function');
    const values=new Map([[LEGACY_KEY,'{"original":true}']]),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
    const store=createCosmicStore(storage);store.write(s);assert.ok(values.has(SAVE_KEY));assert.equal(values.get(LEGACY_KEY),'{"original":true}');assert.equal(store.load().game,'cosmic-corporation');
});
test('explicit archived factory import retains cash, product identity and original source data',async()=>{
    const old=new BusinessSimulation(site,createWarehouseLayout(site.warehouse.width,site.warehouse.height));old.money=1e6;
    old.buildStall();for(let i=0;i<9;i++)old.buyUpgrade('product',0);
    const data=captureSave(old),original=JSON.stringify(data),s=await migrateLegacy(data);
    assert.equal(s.money,old.money);assert.equal(s.planets.venus.departments.fruit.value,25);assert.equal(s.planets.mars.owned,true);
    assert.equal(s.product('venus','fruit').name,old.getProduct(0).name);assert.equal(JSON.stringify(data),original);
    validateCosmicSave(captureCosmicSave(s));
});
