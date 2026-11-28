import test from 'node:test';
import assert from 'node:assert/strict';
import { BusinessNetwork } from '../src/game/simulation/BusinessNetwork.js';
import { EmpireSimulation } from '../src/game/simulation/EmpireSimulation.js';
import { HeadquartersSimulation } from '../src/game/simulation/HeadquartersSimulation.js';
import { captureSave, restoreSave, validateSave, createSaveStore } from '../src/game/simulation/saveGame.js';
import { aggregateNetwork, semanticLevel, cheapestPath } from '../src/game/simulation/networkGraph.js';
import { networkLocations, cargoProfiles, CURVATURE_PROPULSION } from '../src/game/data/businessNetwork.js';
import { departments } from '../src/game/data/departments.js';
import { networkScreenPoint, networkWorldPoint } from '../src/game/ui/businessNetworkView.js';
import { SimulationClock } from '../src/game/simulation/SimulationClock.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, `${a} ~= ${b}`);
const descriptor=(index=0,rate=.4)=>({ factoryId:'aster-vale',productId:departments[index].catalog[0].id,department:departments[index].type,value:5+index*10,rate,capacity:300 });
function setup(lines=[descriptor()]) {const wallet={money:1e5,sales:0};const n=new BusinessNetwork(wallet,()=>lines);for(const m of n.nodes.filter(n=>n.kind==='market'))for(const department of Object.keys(cargoProfiles))n.assignSupplier({factoryId:'aster-vale',marketId:m.id,department,mode:'excess',priority:0});return {wallet,n,lines};}
function atlantic(n,cold=true) {
 assert.ok(n.buyHub('kite-anchorage'));
 assert.ok(n.buildRoute('aster-vale','kite-anchorage',{technology:'shuttle',refrigerated:cold}));
 assert.ok(n.buildRoute('kite-anchorage','velour-arcade',{technology:'freighter',refrigerated:cold}));
 assert.ok(n.buildRoute('kite-anchorage','ember-caravan',{technology:'freighter',refrigerated:cold}));
}

test('a new Aster Vale factory earns from zero through the home market without people',()=>{
 const s=new EmpireSimulation();assert.equal(s.money,0);assert.equal(s.network.node('aster-vale').region,'vale-lanes');
 s.update(120);assert.ok(s.money>0);assert.ok(s.network.stats.delivered>0);assert.deepEqual(s.agents,[]);assert.deepEqual(s.employees,[]);assert.deepEqual(s.customers,[]);
 near(s.money,s.network.stats.netRevenue);near(s.network.stats.netRevenue,s.network.stats.grossRevenue-s.network.stats.freightExpense-s.network.stats.operatingExpense-s.network.stats.importExpense);
});

test('route preview is free; explicit construction charges once and duplicate/invalid routes do not charge',()=>{
 const {n,wallet}=setup();const initial=wallet.money;
 const q=n.quote('aster-vale','helio-bazaar',{technology:'shuttle'});assert.ok(q.valid&&q.affordable);assert.equal(wallet.money,initial);assert.equal(n.routes.length,1);
 assert.ok(n.buildRoute('aster-vale','helio-bazaar',{technology:'shuttle'}));near(wallet.money,initial-q.cost);
 assert.equal(n.buildRoute('helio-bazaar','aster-vale',{technology:'courier'}),false);near(wallet.money,initial-q.cost);
 for(const options of [{technology:'bogus'},{technology:'__proto__'},{quality:NaN}])assert.equal(n.quote('aster-vale','velour-arcade',options).valid,false);
 assert.equal(n.quote('aster-vale','velour-arcade',{technology:'shuttle'}).valid,false);
 assert.equal(n.quote('aster-vale','velour-arcade',{technology:'freighter'}).valid,true);
 assert.equal(n.quote('aster-vale','kite-anchorage',{technology:'shuttle'}).valid,false);
 wallet.money=0;assert.equal(n.buildRoute('aster-vale','velour-arcade',{technology:'courier'}),false);assert.equal(wallet.money,0);
});

test('costs distinguish one-time infrastructure, cargo type, equipment, size and vehicle quality',()=>{
 const {n}=setup();const fruit=n.quote('aster-vale','velour-arcade',{technology:'courier'}, {department:'fruit',value:5},10);
 const meat=n.quote('aster-vale','velour-arcade',{technology:'courier'}, {department:'meat',value:10},10);
 assert.ok(fruit.valid&&meat.valid);assert.equal(meat.cargoAllowed,false);assert.ok(fruit.cargoAllowed);
 const cold=n.quote('aster-vale','velour-arcade',{technology:'courier',refrigerated:true}, {department:'meat',value:10},20);
 assert.ok(cold.cargoAllowed);assert.ok(cold.cost>fruit.cost);assert.ok(cold.unitExpense>fruit.unitExpense);near(cold.shipmentExpense,cold.unitExpense*20);
 const better=n.quote('aster-vale','velour-arcade',{technology:'courier',quality:3});assert.ok(better.capacity>fruit.capacity);assert.ok(better.seconds<fruit.seconds);assert.ok(better.unitExpense<fruit.unitExpense);assert.ok(better.cost>fruit.cost);
});

test('automatic distribution uses multi-hop shared infrastructure to reach Europe and Africa',()=>{
 const {n}=setup([descriptor(0,2),descriptor(1,1)]);atlantic(n);n.upgradeRoute(n.routes[1].id);n.upgradeRoute(n.routes[1].id);n.setPolicy({freightBudget:1e5});
 for(let i=0;i<600;i++)n.advance(1);
 assert.ok(n.nodeRevenue['velour-arcade']>0);assert.ok(n.nodeRevenue['ember-caravan']>0);
 assert.ok(n.lastDeliveries.some(d=>d.productId===departments[1].catalog[0].id));
 assert.equal(n.routes.length,4,'No product-specific routes are created');
 for(const r of n.routes)assert.ok(r.lastUsed<=r.capacity+1e-9);
 assert.ok(n.summary().bottlenecks.length>0);
});

test('meat cannot cross a standard connection while footwear can',()=>{
 const {n}=setup([descriptor(1),descriptor(5)]);n.toggleRoute('home-market');
 assert.ok(n.buildRoute('aster-vale','velour-arcade',{technology:'courier'}));n.setPolicy({freightBudget:1e5});n.advance(120);
 assert.ok(n.nodeRevenue['velour-arcade']>0);
 assert.ok(n.lastDeliveries.every(d=>d.productId===departments[5].catalog[0].id));
 assert.ok(n.inventory().find(s=>s.department==='meat').quantity>0);
});

test('route capacity is consumed once across all products, not independently per department',()=>{
 const {n}=setup([descriptor(0,2),descriptor(1,2),descriptor(2,2)]);n.routes[0].capacity=.5;n.setPolicy({freightBudget:1e5});
 n.advance(1);const freight=[...n.deliveries.values()];
 const mass=freight.reduce((s,b)=>s+b.quantity*cargoProfiles[b.department].mass,0);
 near(mass,.5);assert.ok(freight.length>=1);near(n.routes[0].lastUsed,.5);
});

test('stock, in-transit batches and delivered quantities conserve production',()=>{
 const {n}=setup([descriptor(0,1),descriptor(1,.8)]);n.addStock(descriptor(),14);atlantic(n);n.advance(420);
 near(n.stats.produced+14,n.summary().stock+n.summary().inTransit+n.stats.delivered);
 near(n.stats.netRevenue,n.stats.grossRevenue-n.stats.freightExpense-n.stats.operatingExpense-n.stats.importExpense);
 assert.ok([...n.stock.values()].every(s=>s.quantity>=0));
});

test('one-second economy is deterministic across different frame partitions',()=>{
 const a=setup(),b=setup();atlantic(a.n);atlantic(b.n);
 a.n.advance(180);for(let i=0;i<1800;i++)b.n.advance(.1);
 assert.deepEqual(a.n.capture(),b.n.capture());near(a.wallet.money,b.wallet.money);
});

test('pausing and dismantling preserve in-transit deliveries and refund recoverable infrastructure',()=>{
 const {n,wallet,lines}=setup();n.toggleRoute('home-market');const initial=wallet.money;
 n.buildRoute('aster-vale','velour-arcade',{technology:'courier'});const route=n.routes.at(-1);const invested=route.invested;
 n.advance(5);assert.ok(n.deliveries.size>0);const expected=[...n.deliveries.values()].reduce((s,b)=>s+b.quantity*(b.unitValue-b.unitExpense-(b.unitOperatingCost??0)-(b.unitImportCost??0)),0);
 n.toggleRoute(route.id);lines.length=0;assert.ok(n.removeRoute(route.id));near(wallet.money,initial);
 n.advance(120);near(wallet.money,initial+expected);const paid=wallet.money;n.advance(120);near(wallet.money,paid);
 assert.equal(n.removeRoute('home-market'),false);assert.ok(invested>0);
});

test('freight budget, export policy and reserve constrain automatic allocation without construction',()=>{
 const {n}=setup([descriptor(0,2)]);n.buildRoute('aster-vale','velour-arcade',{technology:'courier'});const routes=n.routes.length;
 n.setPolicy({freightBudget:.05});n.advance(59);assert.ok(n.expenseCommitted<=.05+1e-10);
 n.setPolicy({exports:false,freightBudget:100});n.advance(1);assert.ok([...n.deliveries.values()].filter(b=>b.departedAt>=60).every(b=>b.to==='luma-exchange'));
 n.setPolicy({reserve:.5});n.stock.clear();n.advance(5);assert.equal(n.routes[0].lastUsed,0);assert.ok(n.summary().stock>0);
 assert.equal(n.routes.length,routes);
});

test('capacity upgrades are bounded and raise invested value for recovery',()=>{
 const {n,wallet}=setup();n.buildRoute('aster-vale','helio-bazaar',{technology:'shuttle'});const r=n.routes.at(-1),initial=wallet.money+r.invested;
 assert.ok(n.upgradeRoute(r.id));assert.ok(n.upgradeRoute(r.id));assert.equal(n.upgradeRoute(r.id),false);assert.equal(r.quality,3);near(r.capacity,2.4);
 n.removeRoute(r.id);near(wallet.money,initial);
});

test('bulk investment respects a one-time budget, prioritizes low levels and preserves stall progression',()=>{
 const s=new EmpireSimulation();s.money=1e6;s.buildStall();s.expandShop(0);s.buildDisplay(0);
 s.buyUpgrade('product',0,0);const money=s.money,initial=s.getDisplayLevels(0,1).product;
 const result=s.bulkUpgrade(100,'canada');assert.ok(result.count>0);assert.ok(result.spent<=100);near(money-s.money,result.spent);
 assert.ok(s.getDisplayLevels(0,1).product>initial);assert.equal(s.stalls.length,2);assert.equal(s.stalls[0].displaysBuilt,2);
 assert.deepEqual(s.bulkUpgrade(100,'unknown'),{count:0,spent:0});
});

test('existing factory saves migrate without changing money, product levels or purchased systems',()=>{
 const old=new HeadquartersSimulation();old.money=1e12;while(old.buildStall()){}old.buyShip();while(old.buildStall()){}
 old.buyUpgrade('product',0);old.expandShop(0);old.buildDisplay(0);old.buildCashier(0);old.buyStockerUpgrade(0,'capacity');old.buyLiftUpgrade('speed');
 const data=captureSave(old),s=new EmpireSimulation();restoreSave(s,data);const now=captureSave(s);
 for(const key of ['money','sales','advertisingLevel','cashiers','checkoutLevel','ship','stalls'])assert.deepEqual(now[key],data[key]);
 assert.equal(s.productionLines().length,8);assert.equal(s.customers.length,0);assert.equal(s.network.nodes.length,6);
});

test('network save roundtrip preserves fractional accounting and pending deliveries exactly',()=>{
 const a=new EmpireSimulation();a.money=1e5;a.buildStall();atlantic(a.network);a.update(73.25);
 const save=captureSave(a);validateSave(save);const b=new EmpireSimulation();restoreSave(b,save);
 assert.deepEqual(captureSave(b),save);a.update(180);b.update(180);assert.deepEqual(captureSave(a),captureSave(b));
});

test('malformed network saves cannot overwrite a valid existing save',()=>{
 const s=new EmpireSimulation();s.update(20);const saved=captureSave(s);let text=JSON.stringify(saved);const store=createSaveStore(()=>({getItem:()=>text,setItem:(key,v)=>text=v}));
 for(const mutate of [d=>d.network.stock.push({factoryId:'bogus'}),d=>d.network.routes[0].capacity=NaN,d=>d.network.policy.freightBudget=-1,d=>d.network.deliveries.push(['x',{quantity:Infinity}])]) {
  const bad=structuredClone(saved);mutate(bad);assert.throws(()=>validateSave(bad));assert.equal(store.write(bad),false);assert.deepEqual(JSON.parse(text),saved);
 }
});

test('semantic zoom conserves membership and combines infrastructure without changing underlying state',()=>{
 const {n}=setup();atlantic(n);const original=n.capture();
 assert.equal(semanticLevel(1.5),'locations');assert.equal(semanticLevel(.8),'regions');assert.equal(semanticLevel(.3),'planets');assert.equal(semanticLevel(.16),'systems');
 for(const [level,count]of [['locations',6],['regions',5],['planets',1],['systems',1]]){
  const g=aggregateNetwork(n.nodes,n.routes,level);assert.equal(g.nodes.length,count);assert.equal(g.nodes.reduce((s,g)=>s+g.members.length,0),6);
  for(const e of g.edges)near(e.capacity,e.routes.reduce((s,r)=>s+r.capacity,0));
 }
 assert.deepEqual(n.capture(),original);
});

test('camera transforms preserve pointer anchors at desktop and phone sizes',()=>{
 for(const [w,h]of [[1280,800],[390,480]])for(const zoom of [.16,.5,1.4,2.8]) {
  const c={x:790,y:440,zoom},p={x:1110,y:300};const s=networkScreenPoint(p,c,w,h),back=networkWorldPoint(s,c,w,h);near(back.x,p.x);near(back.y,p.y);
 }
});

test('routing chooses the cheapest eligible path and ignores paused or incompatible links',()=>{
 const routes=[{id:'direct',from:'a',to:'c',cost:9},{id:'ab',from:'a',to:'b',cost:2},{id:'bc',from:'b',to:'c',cost:3}];
 assert.deepEqual(cheapestPath('a','c',routes,r=>r.cost).map(r=>r.id),['ab','bc']);routes[1].paused=true;
 assert.deepEqual(cheapestPath('a','c',routes,r=>r.cost).map(r=>r.id),['direct']);assert.equal(cheapestPath('a','z',routes,r=>r.cost),null);
});

test('interstellar capabilities remain gated by the exact planned technology name',()=>{
 assert.equal(CURVATURE_PROPULSION,'CURVATURE PROPULSION');const {n}=setup();n.nodes.push({...networkLocations[3],id:'future',system:'alpha-centauri'});
 const quote=n.quote('aster-vale','future',{technology:'courier'});assert.equal(quote.valid,false);assert.match(quote.reason,/CURVATURE PROPULSION/);
});

test('numerical background catchup retains elapsed time without double counting',()=>{
 const s=new EmpireSimulation();let now=0;const clock=new SimulationClock(s,()=>now);now=650000;clock.advance();assert.equal(s.network.elapsed,600);clock.advance();assert.equal(s.network.elapsed,650);clock.advance();assert.equal(s.network.elapsed,650);
});


test('product levels and purchased machinery improve manufacturing without repricing existing stock',()=>{
 const s=new EmpireSimulation();s.money=1e5;s.network.toggleRoute('home-market');s.update(10);
 const oldValue=s.network.inventory()[0].value,base=s.productionLines()[0];
 s.buyUpgrade('product',0,0);const product=s.getProduct(0,undefined,0);assert.ok(product.price>base.value);
 assert.equal(s.network.inventory()[0].value,oldValue);
 s.buyUpgrade('servers',0,0);s.buildCashier(0);s.buyStockerUpgrade(0,'speed');s.buyStockerUpgrade(0,'capacity');s.buyLiftUpgrade('speed');s.buyLiftUpgrade('capacity');
 const line=s.productionLines()[0];assert.ok(line.rate>base.rate);assert.ok(line.capacity>base.capacity);s.update(10);
 const value=s.network.inventory()[0].value;assert.ok(value>oldValue&&value<product.price);
});
