import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {BOOSTS,boostModifiers} from '../src/cosmic/boosts.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave,createCosmicStore} from '../src/cosmic/save.js';
import {planets,research} from '../src/cosmic/data.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {economyMoney,profitFactor} from '../src/cosmic/economyFormat.js';
import {ownWorld} from './helpers/cosmic-fixtures.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<=Math.max(1e-8,Math.abs(b)*1e-11),`${a} != ${b}`);
const checkpoint=s=>validateCosmicSave(captureCosmicSave(s,100000));

test('compatible temporary bonuses add on the same effect and respect their own expirations',()=>{
    const definitions={a:{family:'one',effects:{profit:2}},b:{family:'two',effects:{profit:3}},c:{family:'one',effects:{profit:1.5}}};
    const state={active:[{type:'a',planetId:null,startsAt:0,endsAt:10},{type:'b',planetId:'venus',startsAt:0,endsAt:20},
        {type:'c',planetId:null,startsAt:0,endsAt:30}]};
    assert.equal(boostModifiers(state,'venus',5,definitions).profit,4,'+100% and +200% give +300%, not ×6');
    assert.equal(boostModifiers(state,'venus',10,definitions).profit,3.5,'Each family uses its strongest unexpired effect');
    assert.equal(boostModifiers(state,'mars',5,definitions).profit,2,'Planet boosts do not leak');
    assert.equal(boostModifiers(state,'venus',30,definitions).profit,1);
});

test('compatible boosts combine separate economic stages, duplicates extend time instead of strength',()=>{
    const s=new CosmicSimulation();ownWorld(s,planets[1].id);
    const price=s.product('venus','fruit').price,rate=s.rate('venus','fruit'),route=s.transport('venus'),cost=s.quote('venus','fruit','level').cost;
    s.grantBoosts('test',{market:2,overdrive:1,freight:1,rush:1});
    for(const type of Object.keys(BOOSTS))assert.equal(s.activateBoost(type,'venus'),true);
    near(s.product('venus','fruit').price,price*2);near(s.rate('venus','fruit'),rate*3);
    near(s.transport('venus').capacity,route.capacity*2);assert.ok(s.transport('venus').seconds<=route.seconds);
    assert.equal(s.quote('venus','fruit','level').cost,cost,'Temporary profit must not raise upgrade prices');
    assert.equal(s.boostBonuses(planets[1].id).production,1,'Planet boosts have a single target');
    assert.equal(s.boostBonuses(planets[1].id).profit,2,'Global boosts reach every world');
    assert.equal(s.boostBonuses('venus').delivery,3);
    const market=s.boosts.active.find(b=>b.type==='market'),end=market.endsAt;
    assert.equal(s.activateBoost('market'),true);assert.equal(market.endsAt,end+BOOSTS.market.duration);
    assert.equal(s.boostBonuses('venus').profit,2);assert.equal(s.activateBoost('market'),false);
    checkpoint(s);
    // The strongest-per-family rule also holds when effects overlap in data.
    const duplicate={active:[{type:'market',planetId:null,startsAt:0,endsAt:10},{type:'market',planetId:'venus',startsAt:0,endsAt:10}]};
    assert.equal(boostModifiers(duplicate,'venus',1).profit,2);
});

test('manufactured profit persists in cargo; delivery boosts apply only once at an active arrival',()=>{
    const s=new CosmicSimulation();s.advance(4);const ship=s.cargo[0],value=ship.value,arrival=ship.arrivesAt;
    s.grantBoosts('arrival',{rush:1,freight:1});assert.equal(s.activateBoost('rush'),true);s.activateBoost('freight','venus');
    assert.equal(ship.arrivesAt,arrival,'In-flight trips retain their arrival time');assert.equal(ship.value,value);
    const money=s.money;s.advance(arrival-s.elapsed);near(s.money-money,value*3);
    assert.equal(ship.value,0);assert.equal(ship.state,'returning');
    const earned=s.stats.earned;s.advance(1);assert.equal(s.stats.earned,earned,'Returning ships cannot pay again');
    const b=new CosmicSimulation();b.grantBoosts('legacy',{market:1});b.activateBoost('market');b.advance(4);
    const boostedValue=b.cargo[0].value,boostedArrival=b.cargo[0].arrivesAt;
    b.boosts.active[0].endsAt=b.elapsed+1;b.advance(1);
    const before=b.money;b.advance(boostedArrival-b.elapsed);near(b.money-before,boostedValue);
    assert.equal(b.boostBonuses('venus').profit,1,'Expiration never reprices existing inventory');
    const boundary=new CosmicSimulation();boundary.advance(4);const boundaryShip=boundary.cargo[0],ordinary=boundaryShip.value;
    boundary.grantBoosts('boundary',{rush:1});boundary.activateBoost('rush');boundary.boosts.active[0].endsAt=boundaryShip.arrivesAt;
    const cash=boundary.money;boundary.advance(boundaryShip.arrivesAt-boundary.elapsed);near(boundary.money-cash,ordinary);
});

test('manufacturing and delivery profit boosts add against a saved shipment basis instead of compounding',()=>{
    const ordinary=new CosmicSimulation(),boosted=new CosmicSimulation();boosted.grantBoosts('legacy',{market:1});boosted.activateBoost('market');
    ordinary.advance(4);boosted.advance(4);
    const baseValue=ordinary.cargo[0].value;
    near(boosted.cargo[0].value,baseValue*2);near(boosted.cargo[0].items[0].unboostedValue,baseValue);
    boosted.grantBoosts('additive-receipt',{rush:1});boosted.activateBoost('rush');
    near(boosted.projected('venus'),ordinary.projected('venus')*4);
    const saved=checkpoint(boosted),restored=new CosmicSimulation();
    const receipt=restoreCosmicSave(restored,saved,saved.savedAt+6000);
    near(receipt.earned,baseValue*4);near(restored.stats.earned,baseValue*4);
    boosted.advance(6);assert.deepEqual(restored.capture(),boosted.capture());
    const bad=structuredClone(saved);bad.state.planets.venus.ships[0].items[0].unboostedValue=bad.state.planets.venus.ships[0].items[0].value+1;
    assert.throws(()=>validateCosmicSave(bad));
    // Legacy inventory has no recoverable temporary-profit decomposition. Its
    // saved value remains the ordinary basis and is never reduced on migration.
    const legacy=captureCosmicSave(ordinary,10000);delete legacy.state.logistics;for(const item of legacy.state.planets.venus.ships[0].items)delete item.unboostedValue;
    for(const lot of legacy.state.planets.venus.departments.fruit.stock)delete lot.unboostedValue;
    const old=new CosmicSimulation();restoreCosmicSave(old,legacy,16000);near(old.stats.earned,baseValue);
});

test('offline replay segments at boost boundaries and matches live ticks, including fractional activation',()=>{
    const live=new CosmicSimulation();live.advance(.4);live.grantBoosts('earned',{market:1,overdrive:1,freight:1,rush:1});
    for(const type of Object.keys(BOOSTS))live.activateBoost(type,'venus');
    const file=checkpoint(live),offline=new CosmicSimulation();
    for(let n=0;n<1800;n++)live.advance(1);
    const report=restoreCosmicSave(offline,file,file.savedAt+1800000);
    near(offline.fraction,live.fraction);const liveState=live.capture();liveState.fraction=offline.fraction;
    assert.deepEqual(offline.capture(),liveState);near(report.earned,live.stats.earned);
    assert.equal(report.expiredBoosts.length,4);assert.ok(report.delivered>0);assert.ok(report.produced>0);
    const next=captureCosmicSave(offline,file.savedAt+1800000),again=new CosmicSimulation();
    assert.equal(restoreCosmicSave(again,next,next.savedAt).earned,0);assert.deepEqual(again.capture(),offline.capture());
});

test('offline cap expires elapsed boosts, rejects invalid clocks and keeps a backward-clock high-water mark',()=>{
    const s=new CosmicSimulation();s.grantBoosts('supply',{market:100});
    for(let n=0;n<100;n++)s.activateBoost('market');
    const file=checkpoint(s),copy=new CosmicSimulation(),report=restoreCosmicSave(copy,file,file.savedAt+3*86400000);
    assert.equal(report.seconds,ECONOMY.offline.maximumSeconds);assert.equal(report.capped,true);assert.deepEqual(copy.boosts.active,[]);
    const backward=new CosmicSimulation(),notice=restoreCosmicSave(backward,file,0);
    assert.equal(notice.earned,0);assert.equal(notice.clockAdjusted,true);assert.equal(captureCosmicSave(backward,5000).savedAt,file.savedAt);
    for(const now of [NaN,Infinity,-1,1e14])assert.throws(()=>restoreCosmicSave(new CosmicSimulation(),file,now));
    const values=new Map(),store=createCosmicStore({getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)});
    store.write(backward);const anchor=backward.clockAnchor;assert.ok(anchor>=file.savedAt);assert.equal(captureCosmicSave(backward,1).savedAt,anchor);
});

test('boost claims survive reload and prestige, and rediscovered milestones do not farm rewards',()=>{
    const s=new CosmicSimulation();s.money=1e40;s.buyUpgrade('venus','fruit','level',100);
    const count=s.boosts.inventory.overdrive;assert.equal(count,undefined,'Retired boosts are no longer milestone rewards');
    const saved=checkpoint(s),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,saved.savedAt);
    assert.deepEqual(copy.boosts,s.boosts);assert.equal(copy.grantBoosts('milestone:venus:50',{overdrive:1}),false);
    copy.grantBoosts('prestige-fixture',{rush:1});copy.activateBoost('rush');
    for(const world of planets.slice(0,9))ownWorld(copy,world.id);
    copy.researched=research.filter(r=>!(r.galaxy>0)).map(r=>r.id);copy.stats.earned=copy.stats.runEarned=1e30;
    const active=structuredClone(copy.boosts.active);assert.equal(copy.prestige(),false);assert.deepEqual(copy.boosts.active,active);copy.planets.venus.departments.fruit.value=1;copy.runDiscoveries=['fruit:apple'];copy.drainEvents();assert.equal(copy.boosts.inventory.overdrive,count);
    copy.money=1e40;copy.buyUpgrade('venus','fruit','level',100);assert.equal(copy.boosts.inventory.overdrive,count);
    assert.equal(copy.drainEvents().filter(e=>e.kind==='product').at(-1).firstTime,false);
    const old=structuredClone(saved);delete old.state.boosts;const migrated=new CosmicSimulation();restoreCosmicSave(migrated,old,old.savedAt);
    migrated.money=1e40;migrated.planets.venus.departments.fruit.value=49;migrated.buyUpgrade('venus','fruit','level');
    assert.equal(migrated.boosts.inventory.overdrive??0,0,'Old milestones are marked claimed during migration');
    checkpoint(copy);checkpoint(migrated);
});

test('invalid boost data and activation cannot spend inventory or contaminate saves',()=>{
    const s=new CosmicSimulation(),saved=checkpoint(s),original=structuredClone(s.boosts);
    for(const type of ['missing','__proto__','toString'])assert.equal(s.activateBoost(type),false);
    s.boosts.inventory.freight=1;assert.equal(s.activateBoost('freight','mars'),false);assert.equal(s.boosts.inventory.freight,1);
    s.boosts=original;assert.equal(s.grantBoosts('bad',{market:Infinity}),false);assert.deepEqual(s.boosts,original);
    for(const mutate of [b=>b.inventory.market=-1,b=>b.inventory.toString=1,b=>b.inventory.market=Infinity,
        b=>b.claims.push('welcome'),b=>b.active.push({type:'market',planetId:null,startsAt:0,endsAt:0}),
        b=>b.active.push({type:'freight',planetId:'mars',startsAt:0,endsAt:10}),
        b=>b.active.push({type:'__proto__',planetId:null,startsAt:0,endsAt:10})]) {
        const bad=structuredClone(saved);mutate(bad.state.boosts);assert.throws(()=>validateCosmicSave(bad));
    }
});

test('full catalog, legacy bonuses and stacked boosts retain ample finite numeric headroom',()=>{
    const s=new CosmicSimulation();s.galaxy=1;s.charters=1e9;s.researched=research.map(r=>r.id);
    s.grantBoosts('stress',{market:1,rush:1});s.activateBoost('market');s.activateBoost('rush');
    for(const world of planets) {
        ownWorld(s,world.id);const p=s.planets[world.id],d=p.departments[world.department];
        d.value=ECONOMY.maxProductLevel;d.speed=50;d.legacyMultiplier=1e20;p.legacyTransportBonus=1e20;p.packaging=10;p.transport=24;s.ensureShips(world.id);
        for(const value of [s.product(world.id,world.department).price,s.projected(world.id),s.upgradeCost(world.id,world.department,'level',9999)])assert.ok(Number.isFinite(value)&&value>0);
    }
    s.money=1e150;s.advance(3600);checkpoint(s);assert.ok(Number.isFinite(s.stats.earned));
    for(const value of [1e30,1e150,1e240,Number.MAX_VALUE])assert.ok(!/Infinity|NaN|∞/.test(economyMoney(value)+profitFactor(value)));
    assert.equal(economyMoney(Infinity),'—');assert.equal(profitFactor(NaN),'—');
});

test('absolute level investment still rises; research and charters accelerate purchases without raising prices',()=>{
    const s=new CosmicSimulation();
    const payback=level=>s.upgradeCost('venus','fruit','level',level)/s.product('venus','fruit',level).price;
    assert.ok(s.upgradeCost('venus','fruit','level',1000)>s.upgradeCost('venus','fruit','level',100));
    assert.ok(s.upgradeCost('venus','fruit','level',4000)>s.upgradeCost('venus','fruit','level',1000));
    for(const level of [100,1000,4000])assert.ok(Number.isFinite(payback(level))&&payback(level)>0);
    const quote=s.quote('venus','fruit','level').cost;
    s.charters=30;s.researched=research.filter(r=>['production','capacity','drives','charter'].includes(r.id)).map(r=>r.id);
    assert.equal(s.quote('venus','fruit','level').cost,quote);
    assert.ok(s.product('venus','fruit').price>.75*4,'Permanent progression retains its economic advantage');
});
