import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets,planetById} from '../src/cosmic/data.js';
import {RETAIL,RETAILERS} from '../src/cosmic/retailConfig.js';
import {retailEffortFactor} from '../src/cosmic/retailRules.js';
import {RAW_MATERIALS,MATERIALS,CRAFTING_RECIPE_BY_ID as RECIPES} from '../src/cosmic/craftingRecipes.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {addMaterial,inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {ownWorld} from './helpers/cosmic-fixtures.js';
const cycle=id=>RETAILERS.find(d=>d.id===id).cycleSeconds;
const apple='product:fruit:apple',bread='product:bakery:white-bread',meat='product:meat:chicken-breast',juice='crafted:pressed-apple-juice';
const near=(a,b)=>assert.ok(Math.abs(a-b)<=Math.max(1e-8,Math.abs(b)*1e-10),`${a} != ${b}`);
function fixture(last=4,level=2100){const s=new CosmicSimulation();for(const p of planets.slice(0,last+1)){ownWorld(s,p.id);s.planets[p.id].departments[p.department].value=level;}s.workshop.unlock(false);s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe&&t.level<=level).map(t=>t.id);s.money=1e280;return s;}
function stock(s,id,quantity,unit=10){assert.equal(s.workshop.setPolicy(id,'store'),true,id);assert.equal(addMaterial(s.crafting.inventory,id,quantity,quantity*unit),true);}
function open(s,id,assignments){assert.equal(s.retailNetwork.buy(id),true,id);if(assignments)assert.equal(s.retailNetwork.configure(id,assignments),true);assert.equal(s.retailNetwork.setActive(id,true),true);}
function directTicks(s,n){const activity={earned:0};for(let i=0;i<n;i++)s.retailNetwork.tick(activity);return activity;}

test('all retailers use real catalog slots and enforce the raw-only premium rule',()=>{
 assert.ok(RETAILERS.length>=10);const s=fixture(29,4800);
 for(const d of RETAILERS){assert.ok(d.multiplier>=1.5&&d.multiplier<=3);if(d.multiplier>=2)assert.ok(d.slots.some(slot=>slot.kind==='crafted'));
  for(const slot of d.slots){assert.ok(s.retailNetwork.eligible(slot).length>0,`${d.id}: ${slot.label}`);for(const id of slot.ids??[])assert.ok(RECIPES[id]);}
 }
});
test('retail unlocks at five planets plus crafting, and premium shops require crafted output',()=>{
 const s=fixture(3);assert.equal(s.retailNetwork.unlocked,false);assert.equal(s.retailNetwork.buy('lunch-counter'),false);
 ownWorld(s,planets[4].id);assert.equal(s.retailNetwork.unlocked,true);assert.equal(s.retailNetwork.offer('lunch-counter').canBuy,true);
 const premium=fixture(7);assert.ok(premium.retailNetwork.requirements('dessert-cafe').some(r=>r.startsWith('Craft ')));
 stock(premium,'crafted:berry-ice-pops',1);assert.deepEqual(premium.retailNetwork.requirements('dessert-cafe'),[]);
 assert.equal(premium.retailNetwork.offer('interstellar-luxury').canBuy,false);
});
test('whole baskets consume exact inputs and pay their actual book value times the retailer premium',()=>{
 const s=fixture();open(s,'lunch-counter',[apple,bread,meat]);s.money=0;
 stock(s,apple,10,100);stock(s,bread,10,120);stock(s,meat,10,80);
 directTicks(s,cycle('lunch-counter'));assert.equal(s.money,480);assert.equal(held(s.crafting.inventory,apple),9);assert.equal(held(s.crafting.inventory,bread),9);
 const stats=s.retail.businesses['lunch-counter'].stats;assert.equal(stats.baskets,1);assert.equal(stats.basis,300);assert.equal(stats.premium,180);assert.equal(stats.revenue,480);
 directTicks(s,cycle('lunch-counter')-1);assert.equal(s.money,480);directTicks(s,1);assert.equal(s.money,960);
});
test('missing inputs never pay, negative inventory is impossible, and waiting does not bank unlimited sales',()=>{
 const s=fixture();open(s,'lunch-counter',[apple,bread,meat]);stock(s,apple,100);stock(s,bread,100);s.money=0;
 directTicks(s,1000);assert.equal(s.money,0);assert.equal(s.retail.businesses['lunch-counter'].stats.baskets,0);assert.match(s.retailNetwork.bottleneck('lunch-counter'),/Chicken Breast/);
 stock(s,meat,2);directTicks(s,1);assert.equal(s.money,48);directTicks(s,1);assert.equal(s.money,48);
 directTicks(s,30);assert.equal(s.money,96);assert.equal(held(s.crafting.inventory,meat),0);assert.equal(held(s.crafting.inventory,apple),98);
});
test('crafted retail appraisal uses recorded ingredients plus final manufacturing effort, never current product prices',()=>{
 const s=fixture(7),dessert='crafted:berry-ice-pops',water='product:beverage:bottled-water';stock(s,dessert,4,200);open(s,'dessert-cafe',[apple,water,dessert]);stock(s,apple,4,100);stock(s,water,4,80);s.money=0;
 const expected=(100+80+200*retailEffortFactor(dessert))*2.2;directTicks(s,cycle('dessert-cafe'));near(s.money,expected);
 const stats=s.retail.businesses['dessert-cafe'].stats;near(stats.basis,380);near(stats.premium,expected-380);
 s.planets.venus.departments.fruit.value=4800;directTicks(s,cycle('dessert-cafe'));near(s.money,expected*2);
 assert.ok(s.retailNetwork.report('dessert-cafe').stats.revenue<1e10);
});
test('delivery routing keeps only retail buffers and protected units while excess sells once',()=>{
 const s=fixture();open(s,'lunch-counter',[apple,bread,meat]);s.workshop.setPolicy(apple,'sell');s.retailNetwork.setReserve(apple,2,3);
 const cash=s.workshop.receive({items:[{department:'fruit',productId:'apple',quantity:20,value:200,unboostedValue:200}]},'venus');
 assert.equal(cash,100);assert.equal(held(s.crafting.inventory,apple),10);assert.equal(s.crafting.inventory[apple].value,100);
 s.retailNetwork.setActive('lunch-counter',false);s.workshop.settleAutosell();assert.equal(held(s.crafting.inventory,apple),5);
 assert.equal(s.workshop.sellable(apple),0);s.retailNetwork.setReserve(apple,0,0);s.workshop.settleAutosell();assert.equal(held(s.crafting.inventory,apple),0);
});
test('every retailer can open, consume its configured assortment and complete a real sale',()=>{
 for(const d of RETAILERS){
  const s=fixture(29,4800),items=s.retailNetwork.defaults(d);
  items.forEach((id,index)=>stock(s,id,d.slots[index].quantity*2));
  s.money=s.retailNetwork.offer(d.id).cost;open(s,d.id,items);assert.equal(s.money,0);
  directTicks(s,d.cycleSeconds);assert.equal(s.retail.businesses[d.id].stats.baskets,1,d.id);assert.ok(s.money>0);
  items.forEach((id,index)=>assert.equal(held(s.crafting.inventory,id),d.slots[index].quantity));validateCosmicSave(captureCosmicSave(s));
 }
});
test('retail buffers sit above an existing crafting stock target and follow policy changes',()=>{
 const s=fixture();open(s,'lunch-counter',[apple,bread,meat]);s.workshop.setPolicy(apple,'excess',10);
 assert.equal(s.retailNetwork.holdTarget(apple),15);const cash=s.workshop.receive({items:[{department:'fruit',productId:'apple',quantity:20,value:200,unboostedValue:200}]},'venus');
 assert.equal(cash,50);assert.equal(held(s.crafting.inventory,apple),15);assert.equal(s.retailNetwork.available(apple,'retail'),5);
 s.workshop.setPolicy(apple,'sell');assert.equal(s.retailNetwork.holdTarget(apple),5);
 s.retailNetwork.setReserve(apple,2,3);assert.equal(s.retailNetwork.holdTarget(apple),10);
});
test('crafting and upgrade partitions are protected from other uses and retail',()=>{
 const s=fixture();s.planets.venus.departments.fruit.value=500;stock(s,apple,36);s.retailNetwork.setReserve(apple,12,18);
 // Craft reserves cannot fund levels; upgrade reserves cannot start crafts.
 assert.equal(s.workshop.requirements(juice)[0].held,18);assert.equal(s.workshop.enqueue(juice),true);assert.equal(held(s.crafting.inventory,apple),24);
 assert.equal(s.retailNetwork.available(apple,'upgrade'),12);assert.equal(s.buyUpgrade('venus','fruit','level'),true);assert.equal(held(s.crafting.inventory,apple),15);
 const before=s.capture();assert.equal(s.buyUpgrade('venus','fruit','level'),false);assert.deepEqual(s.capture(),before);
 assert.equal(s.workshop.enqueue(juice),true);assert.equal(s.crafting.queue.at(-1).status,'waiting');
 assert.equal(s.workshop.sell(apple,1),false);assert.equal(s.retailNetwork.available(apple,'retail'),0);
 assert.equal(s.workshop.canConsume([{id:apple,quantity:2},{id:apple,quantity:2}],'upgrade'),false);
});
test('distribution priority decides between a waiting craft and a complete retail basket atomically',()=>{
 for(const priority of ['crafting','retail']){
  const s=fixture();open(s,'lunch-counter',[apple,bread,meat]);s.retailNetwork.setPriority(priority);s.retail.businesses['lunch-counter'].credit=cycle('lunch-counter');
  stock(s,bread,1);stock(s,meat,1);assert.equal(s.workshop.enqueue(juice),true);stock(s,apple,RECIPES[juice].ingredients[0].quantity);s.advance(1);
  if(priority==='crafting'){assert.equal(s.retail.businesses['lunch-counter'].stats.baskets,0);assert.equal(s.crafting.queue[0].status,'running');assert.equal(held(s.crafting.inventory,apple),0);}
  else{assert.equal(s.retail.businesses['lunch-counter'].stats.baskets,1);assert.equal(s.crafting.queue[0].status,'waiting');assert.equal(held(s.crafting.inventory,apple),RECIPES[juice].ingredients[0].quantity-1);}
 }
});
test('multiple shops share finite inventory with rotating access and cannot multiply a shared product',()=>{
 const s=fixture();open(s,'lunch-counter',[apple,bread,meat]);open(s,'produce-market',[apple,'product:fruit:banana',bread]);
 stock(s,apple,1);stock(s,bread,2);stock(s,meat,1);stock(s,'product:fruit:banana',1);s.money=0;directTicks(s,60);
 const stats=Object.values(s.retail.businesses).map(b=>b.stats);assert.equal(stats.reduce((n,r)=>n+r.baskets,0),1);assert.equal(held(s.crafting.inventory,apple),0);
 assert.ok(s.money===48||s.money===57);assert.equal(Object.values(s.crafting.inventory).reduce((n,l)=>n+l.quantity,0),2);
});
test('retail capacity investments charge money once, add finite throughput and preserve quoted prices',()=>{
 const s=fixture();const first=s.retailNetwork.offer('lunch-counter');s.money=first.cost*.99;assert.equal(s.retailNetwork.buy('lunch-counter'),false);s.money=first.cost;
 assert.equal(s.retailNetwork.buy('lunch-counter'),true);assert.equal(s.money,0);const cost=s.retailNetwork.offer('lunch-counter').cost;s.planets.venus.departments.fruit.value=4800;assert.equal(s.retailNetwork.offer('lunch-counter').cost,cost);
 for(let tier=1;tier<RETAIL.capacity.length;tier++){s.money=s.retailNetwork.offer('lunch-counter').cost;assert.equal(s.retailNetwork.buy('lunch-counter'),true);assert.equal(s.money,0);}
 assert.equal(s.retailNetwork.offer('lunch-counter').max,true);assert.equal(s.retailNetwork.buy('lunch-counter'),false);
 assert.equal(s.retailNetwork.offer('lunch-counter').capacity,60/cycle('lunch-counter')*RETAIL.capacity.at(-1));
});
test('maximum capacity sells the exact number of whole baskets, including multiple baskets in one second',()=>{
 const s=fixture(),clothes='product:clothing:plain-t-shirt',shoes='product:footwear:canvas-sneakers';open(s,'outfit-boutique',[clothes,shoes]);
 while(!s.retailNetwork.offer('outfit-boutique').max)assert.equal(s.retailNetwork.buy('outfit-boutique'),true);
 stock(s,clothes,100);stock(s,shoes,100);s.money=0;directTicks(s,60);
 assert.equal(s.retail.businesses['outfit-boutique'].stats.baskets,70);assert.equal(s.money,2100);assert.equal(held(s.crafting.inventory,clothes),30);
});
test('an unused Retail Network changes no normal production, autosell, shipping or earnings',()=>{
 const a=fixture(),b=fixture();b.retailNetwork.tick=()=>{};a.advance(1800);b.advance(1800);assert.deepEqual(a.capture(),b.capture());
});
test('extreme currency and inventory precision cannot create cash or consume an unpaid basket',()=>{
 const s=fixture();open(s,'lunch-counter',[apple,bread,meat]);for(const id of [apple,bread,meat])stock(s,id,1,1e290);s.money=0;
 directTicks(s,60);assert.equal(s.money,0);assert.equal(held(s.crafting.inventory,apple),1);assert.equal(s.retailNetwork.bottleneck('lunch-counter'),'Currency limit');
});
test('invalid assignments, duplicate fruit choices and invalid reserves do not change state',()=>{
 const s=fixture();open(s,'produce-market');const before=s.capture();
 assert.equal(s.retailNetwork.configure('produce-market',[apple,apple,bread]),false);assert.equal(s.retailNetwork.configure('produce-market',[meat,apple,bread]),false);assert.equal(s.retailNetwork.configure('produce-market',[juice,apple,bread]),false);
 assert.equal(s.retailNetwork.setReserve(apple,-1,0),false);assert.equal(s.retailNetwork.setReserve(apple,Infinity,0),false);assert.equal(s.retailNetwork.setBuffer(0),false);assert.equal(s.retailNetwork.setPriority('free-money'),false);assert.deepEqual(s.capture(),before);
});
test('offline retail uses live shipping, crafting, capacity and reservations with no duplicate claims',()=>{
 const a=fixture(7);stock(a,'crafted:berry-ice-pops',8,100);open(a,'dessert-cafe',[apple,'product:beverage:bottled-water','crafted:berry-ice-pops']);open(a,'lunch-counter',[apple,bread,meat]);
 for(const id of [apple,bread,meat,'product:beverage:bottled-water']){a.workshop.selectProduct(RAW_MATERIALS[id].planetId,id);a.workshop.setPolicy(id,'sell');}
 a.retailNetwork.setReserve(apple,2,3);a.advance(37.25);const file=captureCosmicSave(a,100000),b=new CosmicSimulation();validateCosmicSave(file);a.advance(3600.5);
 const report=restoreCosmicSave(b,file,3700500);assert.deepEqual(a.capture(),b.capture());assert.ok(report.retailEarned>0);assert.ok(report.retailPremium>0);
 const saved=captureCosmicSave(b,3700500),c=new CosmicSimulation();const again=restoreCosmicSave(c,saved,3700500);assert.deepEqual(c.capture(),b.capture());assert.equal(again.retailEarned,0);
});
test('old saves receive an empty optional network, preserving their money and inventories',()=>{
 const s=fixture();stock(s,apple,30);const file=captureCosmicSave(s,1000);delete file.state.retail;const copy=new CosmicSimulation();restoreCosmicSave(copy,file,1000);
 assert.deepEqual(copy.retail.businesses,{});assert.equal(copy.money,s.money);assert.deepEqual(copy.crafting.inventory,s.crafting.inventory);assert.equal(copy.retail.priority,'crafting');
});
test('retail saves reject invalid money, assignments, inventory protection and receipts',()=>{
 const s=fixture();open(s,'lunch-counter',[apple,bread,meat]);const file=captureCosmicSave(s);
 for(const mutate of [r=>r.priority='bad',r=>r.bufferBaskets=Infinity,r=>r.businesses['lunch-counter'].tier=9,r=>r.businesses['lunch-counter'].stats.revenue=-1,r=>r.businesses['lunch-counter'].assignments[0]=juice,r=>r.reserves[apple]={crafting:-1,upgrades:0},r=>r.made.push('crafted:no-such-recipe')]){
  const bad=structuredClone(file);mutate(bad.state.retail);assert.throws(()=>validateCosmicSave(bad));
 }
 validateCosmicSave(file);
});
