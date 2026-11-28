import test from 'node:test';
import assert from 'node:assert/strict';
import { MarketEconomy } from '../src/game/simulation/MarketEconomy.js';
import { BusinessNetwork } from '../src/game/simulation/BusinessNetwork.js';
import { EmpireSimulation } from '../src/game/simulation/EmpireSimulation.js';
import { MARKET_RULES } from '../src/game/data/markets.js';
import { networkLocations } from '../src/game/data/businessNetwork.js';
import { departments } from '../src/game/data/departments.js';
import { captureSave, restoreSave, validateSave } from '../src/game/simulation/saveGame.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ~= ${b}`);
const line=(factoryId='aster-vale',department=0,rate=1)=>({factoryId,department:departments[department].type,productId:departments[department].catalog[0].id,value:10,operatingCost:.25,rate,capacity:500});
function network(lines=[line()]){const wallet={money:1e6,sales:0};return {wallet,lines,n:new BusinessNetwork(wallet,()=>lines,{seed:71,clockOrigin:1000,cycleSeconds:120})};}
function europe(n){assert.ok(n.buildRoute('aster-vale','velour-arcade',{technology:'courier',refrigerated:true}));n.toggleRoute('home-market');}

test('configured four-hour market cycles are deterministic, bounded and gradual across reloads',()=>{
 assert.equal(MARKET_RULES.cycleSeconds,14400);const market=networkLocations.find(n=>n.id==='velour-arcade');
 const a=new MarketEconomy({seed:42,clockOrigin:1000}),b=new MarketEconomy();b.restore(a.capture());
 for(const time of [0,3600,14399,14400,86400])assert.deepEqual(a.snapshot(market,'bakery',time),b.snapshot(market,'bakery',time));
 const start=a.snapshot(market,'bakery',0),later=a.snapshot(market,'bakery',14400);assert.notEqual(start.multiplier,later.multiplier);
 for(let time=0;time<86400;time+=30){const x=a.snapshot(market,'fruit',time),y=a.snapshot(market,'fruit',time+1);assert.ok(Math.abs(x.multiplier-y.multiplier)<.02);assert.ok(x.multiplier>.6&&x.multiplier<2.5);assert.ok(['rising','easing','steady'].includes(x.forecast));}
});

test('temporary seeded events expose timing, affected goods and safe modifiers',()=>{
 const market=networkLocations.find(n=>n.id==='velour-arcade');let found;
 for(let seed=0;seed<100&&!found;seed++){const model=new MarketEconomy({seed});for(let t=0;t<14400;t+=300){const e=model.event(market,t);if(e){found={model,e,time:t};break;}}}
 assert.ok(found);assert.ok(found.e.duration>0);assert.ok(found.e.categories.length);assert.deepEqual(found.e.markets,['velour-arcade']);
 assert.equal(found.model.event(market,found.e.endsAt),null);
 const restored=new MarketEconomy();restored.restore(found.model.capture());assert.deepEqual(restored.event(market,found.time),found.e);
});

test('infrastructure alone does not opt a new destination into exports',()=>{
 const {n}=network();europe(n);n.advance(60);assert.equal(n.nodeRevenue['velour-arcade'],undefined);assert.ok(n.summary().stock>0);
 n.assignSupplier({factoryId:'aster-vale',marketId:'velour-arcade',department:'fruit'});n.advance(60);assert.ok(n.nodeRevenue['velour-arcade']>0);
});

test('suppliers choose categories and exact products independently of shared connections',()=>{
 const {n}=network([line(),line('aster-vale',1)]);europe(n);
 n.assignSupplier({factoryId:'aster-vale',marketId:'velour-arcade',department:'fruit',productId:departments[0].catalog[0].id});n.advance(60);
 assert.ok(n.lastDeliveries.some(b=>b.productId===departments[0].catalog[0].id));assert.ok(n.lastDeliveries.every(b=>b.productId!==departments[1].catalog[0].id));
 const id=n.assignments.items.find(a=>a.marketId==='velour-arcade').id;assert.ok(n.removeAssignment(id));n.advance(60);const net=n.nodeRevenue['velour-arcade'];n.advance(60);near(n.nodeRevenue['velour-arcade'],net);
 assert.equal(n.assignSupplier({factoryId:'luma-exchange',marketId:'velour-arcade',department:'fruit'}),false);
 assert.equal(n.assignSupplier({factoryId:'aster-vale',marketId:'velour-arcade',department:'fruit',productId:'invalid'}),false);
});

test('fixed limits, output shares and minimum profit remain standing policies',()=>{
 const {n}=network();europe(n);n.assignSupplier({factoryId:'aster-vale',marketId:'velour-arcade',department:'fruit',mode:'fixed',unitsPerMinute:3});n.advance(59);
 const assigned=n.assignments.items.find(a=>a.marketId==='velour-arcade');assert.ok(assigned.shipped<=3+1e-9);assert.ok(n.summary().stock>0);
 n.assignSupplier({...assigned,minProfit:1e6});n.advance(61);assert.equal(n.assignments.items.find(a=>a.id===assigned.id).shipped,0);
 n.assignSupplier({...assigned,mode:'demand',allocation:.1,minProfit:0});n.advance(20);assert.ok(n.assignments.items.find(a=>a.id===assigned.id).shipped<=6+1e-9);
});

test('two factories share one finite category/market budget and retain separate profit accounts',()=>{
 const {n}=network([line('aster-vale',0,10),line('test-factory',0,10)]);
 const other={...n.node('aster-vale'),id:'test-factory',name:'Specialist factory',region:'test',lat:50,lon:8};n.nodes.push(other);n.owned.add(other.id);europe(n);
 assert.ok(n.buildRoute(other.id,'velour-arcade',{technology:'courier'}));
 n.assignSupplier({factoryId:'aster-vale',marketId:'velour-arcade',department:'fruit',mode:'excess'});n.assignSupplier({factoryId:other.id,marketId:'velour-arcade',department:'fruit',mode:'fixed',unitsPerMinute:.5});
 const market=n.node('velour-arcade');market.demand=.02;
 n.advance(50);const report=n.markets.snapshot(market,'fruit',n.elapsed);
 assert.ok(report.used<=report.categoryCapacity+1e-9);assert.ok(report.marketUsed<=report.purchasingCapacity+1e-9);
 assert.ok(n.factoryAccounts['aster-vale']?.net>0);assert.ok(n.factoryAccounts[other.id]?.net>0);
 near(n.stats.netRevenue,n.stats.grossRevenue-n.stats.freightExpense-n.stats.operatingExpense-n.stats.importExpense);
});

test('dispatch locks prices and fees, even when a demand cycle changes during delivery',()=>{
 const {n,wallet,lines}=network();europe(n);n.assignSupplier({factoryId:'aster-vale',marketId:'velour-arcade',department:'fruit'});n.advance(5);
 const batches=[...n.deliveries.values()];assert.ok(batches.length);const expected=batches.reduce((s,b)=>s+b.quantity*(b.unitValue-b.unitExpense-b.unitOperatingCost-b.unitImportCost),0);
 lines.length=0;n.assignments.items=[];const balance=wallet.money;n.advance(180);near(wallet.money,balance+expected);
});

test('saved market seed, reservations and standing assignments survive new simulation instances',()=>{
 const a=new EmpireSimulation({seed:42,clockOrigin:1000,cycleSeconds:120});a.money=1e5;europe(a.network);a.network.assignSupplier({factoryId:'aster-vale',marketId:'velour-arcade',department:'fruit',mode:'fixed',unitsPerMinute:4});a.update(95.25);
 const save=captureSave(a);validateSave(save);const b=new EmpireSimulation();restoreSave(b,save);assert.deepEqual(captureSave(b),save);
 assert.deepEqual(a.network.marketReport('velour-arcade'),b.network.marketReport('velour-arcade'));a.update(120);b.update(120);assert.deepEqual(captureSave(a),captureSave(b));
});

test('first network milestone saves migrate without abandoning their automatic exports',()=>{
 const a=new EmpireSimulation({seed:42,clockOrigin:1000});a.money=1e5;europe(a.network);a.update(20);const old=captureSave(a);old.network.version=1;
 for(const key of ['markets','assignments','marketAccounts','factoryAccounts','lastWallTime','pendingOffline'])delete old.network[key];
 delete old.network.stats.operatingExpense;delete old.network.stats.importExpense;for(const row of old.network.recent)delete row.markets;
 const b=new EmpireSimulation();restoreSave(b,old);assert.equal(b.money,old.money);assert.ok(b.network.assignments.items.some(a=>a.marketId==='velour-arcade'));
 validateSave(captureSave(b));b.update(120);assert.ok(b.network.nodeRevenue['velour-arcade']>0);
});

test('offline catchup advances demand and income exactly and never counts the same absence twice',()=>{
 const a=new EmpireSimulation({seed:42,clockOrigin:1000,cycleSeconds:120}),b=new EmpireSimulation({seed:42,clockOrigin:1000,cycleSeconds:120});
 a.network.queueOffline(1600);while(a.network.pendingOffline>0)a.network.processOffline(80);b.update(600);
 near(a.money,b.money);assert.equal(a.network.elapsed,600);assert.deepEqual(a.network.markets.capture(),b.network.markets.capture());
 a.network.queueOffline(1600);assert.equal(a.network.pendingOffline,0);
 a.network.queueOffline(1900);a.network.processOffline(100);const save=captureSave(a);const c=new EmpireSimulation();restoreSave(c,save);assert.equal(c.network.pendingOffline,200);
 c.network.queueOffline(2000);assert.equal(c.network.pendingOffline,300);while(c.network.pendingOffline)c.network.processOffline(100);assert.equal(c.network.elapsed,1000);
});

test('invalid demand seeds, assignment limits and accounting are rejected',()=>{
 const original=captureSave(new EmpireSimulation());
 for(const mutate of [s=>s.network.markets.seed=NaN,s=>s.network.markets.cycleSeconds=0,s=>s.network.assignments[0].allocation=-1,s=>s.network.pendingOffline=-1]){const bad=structuredClone(original);mutate(bad);assert.throws(()=>validateSave(bad));}
});
