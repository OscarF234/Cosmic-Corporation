import {materialBandsForPlanet} from '../src/cosmic/planetMaterialCosts.js';
import {ownWorld} from './helpers/cosmic-fixtures.js';
﻿import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {departmentById,planets} from '../src/cosmic/data.js';
import {CRAFTING as C} from '../src/cosmic/craftingConfig.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {CRAFTING_RECIPES as recipes,CRAFTING_RECIPE_BY_ID as byId,RAW_MATERIALS} from '../src/cosmic/craftingRecipes.js';
import {addMaterial,consumeMaterials,inventoryAmount as held} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,validateCosmicSave,restoreCosmicSave,createCosmicStore} from '../src/cosmic/save.js';
const apple='product:fruit:apple',berry='product:fruit:strawberry',juice='crafted:pressed-apple-juice';
const appleLevel=C.bands[0].materials[0].quantity,juiceLevel=C.bands[1].materials[0].quantity;
const juiceInput=byId[juice].ingredients[0].quantity,pureeInput=byId['crafted:strawberry-puree'].ingredients[0].quantity;
const near=(a,b)=>assert.ok(Math.abs(a-b)<=Math.max(1e-7,Math.abs(b)*1e-10),`${a} != ${b}`);
// These inventory/transport fixtures have already learned their level's recipes.
// Purchase gates and research payments are exercised in cosmic-workshop-research.
function fixture(level=C.unlockLevel){const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=level;for(const p of departmentById.fruit.catalog)if(p.unlockLevel<=level)s.remember('fruit',p.id);s.workshop.unlock(false);s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe&&!byId[t.recipe].planetId&&t.level<=level).map(t=>t.id);s.money=1e100;return s;}
function stock(s,id,n,value=n){s.workshop.setPolicy(id,'store');assert.equal(addMaterial(s.crafting.inventory,id,n,value),true);}
test('cash-only introduction ends precisely at level 250; ordinary cash costs are unchanged',()=>{
 const a=fixture(C.unlockLevel-1),b=new CosmicSimulation({materialUpgrades:false});b.planets.venus.departments.fruit.value=C.unlockLevel-1;
 assert.equal(a.quote('venus','fruit','level').cost,b.quote('venus','fruit','level').cost);assert.equal(a.buyUpgrade('venus','fruit','level'),true);assert.equal(a.crafting.unlocked,true);
 const before=a.capture();assert.equal(a.buyUpgrade('venus','fruit','level'),false);assert.deepEqual(a.capture(),before);assert.equal(a.quote('venus','fruit','level').requirements[0].name,'Apple');
 stock(a,apple,appleLevel);const q=a.quote('venus','fruit','level'),cash=a.money;a.money=q.cost;assert.equal(a.buyUpgrade('venus','fruit','level'),true);assert.equal(a.money,0);assert.equal(held(a.crafting.inventory,apple),0);assert.equal(a.planets.venus.departments.fruit.value,C.unlockLevel+1);
 assert.ok(cash>q.cost);
});
test('bulk purchases aggregate requirements across bands and deduct cash and materials atomically',()=>{
 const s=fixture(C.bands[0].to-5);stock(s,apple,appleLevel*5);stock(s,juice,juiceLevel*5);const q=s.quote('venus','fruit','level',10);assert.deepEqual(q.materials,[{id:apple,quantity:appleLevel*5},{id:juice,quantity:juiceLevel*5}]);s.money=q.cost;
 assert.equal(s.buyUpgrade('venus','fruit','level',10),true);assert.equal(s.money,0);assert.deepEqual(s.crafting.inventory,{});assert.equal(s.planets.venus.departments.fruit.value,C.bands[0].to+5);
 const bad=fixture(C.bands[0].to-5);stock(bad,apple,appleLevel*5);stock(bad,juice,juiceLevel*5-1);const before=bad.capture();assert.equal(bad.buyUpgrade('venus','fruit','level',10),false);assert.deepEqual(bad.capture(),before);
 const poor=fixture();stock(poor,apple,10);poor.money=0;const old=poor.capture();assert.equal(poor.buyUpgrade('venus','fruit','level'),false);assert.deepEqual(poor.capture(),old);
});
test('MAX stops exactly at the limiting material; repeated single purchases stop safely',()=>{
 const s=fixture();stock(s,apple,appleLevel*2+1);assert.equal(s.quote('venus','fruit','level','max').count,2);assert.equal(s.buyUpgrade('venus','fruit','level','max'),true);assert.equal(s.planets.venus.departments.fruit.value,C.unlockLevel+2);assert.equal(s.buyUpgrade('venus','fruit','level'),false);assert.equal(held(s.crafting.inventory,apple),1);
 const a=fixture();stock(a,apple,appleLevel*3);let count=0;while(a.buyUpgrade('venus','fruit','level'))count++;assert.equal(count,3);assert.equal(held(a.crafting.inventory,apple),0);
});
test('inventory duplicate requirements are aggregated, with no precision or negative-stock exploits',()=>{
 const inventory={};addMaterial(inventory,apple,5,10);assert.equal(consumeMaterials(inventory,[{id:apple,quantity:3},{id:apple,quantity:3}]),null);assert.equal(inventory[apple].quantity,5);assert.equal(consumeMaterials(inventory,[{id:apple,quantity:2},{id:apple,quantity:3}]),10);assert.deepEqual(inventory,{});
 const s=fixture();stock(s,apple,1e30);assert.equal(s.quote('venus','fruit','level').canBuy,false);assert.equal(s.buyUpgrade('venus','fruit','level'),false);assert.equal(held(s.crafting.inventory,apple),1e30);
});
test('allocations are bounded, default the remainder to newest, save/restore/reset without free resources',()=>{
 const s=fixture(2000);const before=s.stats.produced;assert.equal(s.workshop.setAllocations('venus',{[apple]:20,[berry]:30}),true);const allocation=s.workshop.allocation('venus');near(Object.values(allocation).reduce((a,b)=>a+b,0),100);assert.equal(allocation[apple],20);assert.equal(allocation[berry],30);
 assert.equal(s.workshop.saveProfile('venus'),true);const old=structuredClone(s.crafting.allocations);assert.equal(s.workshop.setAllocations('venus',{[apple]:70,[berry]:40}),false);assert.deepEqual(s.crafting.allocations,old);assert.equal(s.workshop.setAllocations('venus',{'product:fruit:not-a-product':50}),false);
 s.workshop.reset('venus');assert.equal(Object.keys(s.workshop.allocation('venus')).length,1);s.workshop.restoreProfile('venus');assert.deepEqual(s.crafting.allocations,old);assert.equal(s.stats.produced,before);
});
test('default production and deliveries exactly match the money-only baseline',()=>{
 const a=fixture(),b=new CosmicSimulation({materialUpgrades:false});b.restore(a.capture());for(const n of [1,3,17,600]){a.advance(n);b.advance(n);assert.deepEqual(a.capture(),b.capture());}assert.deepEqual(a.crafting.inventory,{});
});
test('allocated ingredients only enter Earth inventory on delivery and cargo conserves produced units',()=>{
 const s=fixture(2000);s.money=0;s.workshop.setAllocations('venus',{[apple]:25});s.workshop.setPolicy(apple,'store');s.advance(4);assert.equal(held(s.crafting.inventory,apple),0);assert.equal(s.money,0);assert.ok(s.planets.venus.ships.some(x=>x.state==='outbound'));
 s.advance(600);assert.ok(held(s.crafting.inventory,apple)>0);assert.ok(s.money>0);
 const p=s.planets.venus,d=p.departments.fruit;near(s.stats.produced,d.stock.reduce((n,i)=>n+i.quantity,0)+p.ships.reduce((n,i)=>n+i.quantity,0)+s.stats.delivered);
 s.money=0;const a=held(s.crafting.inventory,apple),storedValue=s.crafting.inventory[apple].value,cash=s.money;assert.equal(s.workshop.sell(apple,a),true);near(s.money-cash,storedValue);assert.equal(held(s.crafting.inventory,apple),0);assert.equal(s.workshop.sell(apple,a),false);
});
test('delivery storage, autosell and stock targets are mutually exclusive accounting outcomes',()=>{
 for(const [mode,target,kept]of [['sell',0,0],['store',0,10],['excess',4,4]]){const s=fixture();s.workshop.setPolicy(apple,mode,target);const cash=s.workshop.receive({items:[{department:'fruit',productId:'apple',quantity:10,value:100,unboostedValue:100}]},'venus');assert.equal(held(s.crafting.inventory,apple),kept);assert.equal(cash,100-kept*10);assert.equal((s.crafting.inventory[apple]?.value??0)+cash,100);}
 const s=fixture();stock(s,apple,5,50);s.workshop.setPolicy(apple,'excess',4);assert.equal(s.workshop.sell(apple,2),false);assert.equal(s.workshop.sell(apple,1),true);assert.equal(held(s.crafting.inventory,apple),4);
});
test('all ten recipes use real reachable materials and a cycle-free dependency chain',()=>{
 const fruitRecipes=recipes.filter(r=>!r.planetId);assert.equal(fruitRecipes.length,10);assert.equal(new Set(recipes.map(r=>r.id)).size,recipes.length);const s=fixture(4800);
 for(const r of fruitRecipes){assert.equal(s.workshop.accessible(r.id),true);assert.ok(r.output>0&&r.seconds>0&&r.purpose);for(const i of r.ingredients){assert.ok(RAW_MATERIALS[i.id]||byId[i.id]);if(RAW_MATERIALS[i.id])assert.ok(RAW_MATERIALS[i.id].unlockLevel<=r.level);else assert.ok(byId[i.id].level<=r.level);}}
 const fresh=fixture();assert.equal(recipes.filter(r=>fresh.workshop.accessible(r.id)).length,1);for(const band of C.bands)for(const i of band.materials){const a=fixture(band.from-1);assert.equal(a.workshop.accessible(i.id),true);}
});
test('queues consume ingredients when starting, complete once, skip waiting shortages and conserve book value',()=>{
 const s=fixture(1400);assert.equal(s.workshop.enqueue('crafted:strawberry-puree',2),true);assert.equal(s.crafting.queue[0].status,'waiting');stock(s,apple,juiceInput*2,80);assert.equal(s.workshop.enqueue(juice,2),true);assert.equal(held(s.crafting.inventory,apple),0);assert.equal(s.crafting.queue[1].status,'running');
 s.advance(byId[juice].seconds*2-1);assert.equal(held(s.crafting.inventory,juice),8);s.advance(1);assert.equal(held(s.crafting.inventory,juice),16);assert.equal(s.crafting.inventory[juice].value,80);s.advance(100);assert.equal(held(s.crafting.inventory,juice),16);stock(s,berry,pureeInput*2,16);s.advance(51);assert.equal(held(s.crafting.inventory,'crafted:strawberry-puree'),16);assert.equal(s.crafting.queue.length,0);
});
test('repeat targets account for queued outputs and crafted autosell respects its explicit policy',()=>{
 const s=fixture();s.money=0;stock(s,apple,juiceInput*10,400);s.workshop.setTarget(juice,24);s.advance(61);assert.equal(held(s.crafting.inventory,juice),24);assert.equal(s.crafting.queue.length,0);s.advance(100);assert.equal(held(s.crafting.inventory,juice),24);s.workshop.setTarget(juice,0);s.workshop.setPolicy(juice,'sell');const money=s.money;s.workshop.enqueue(juice,1);s.advance(20);assert.equal(held(s.crafting.inventory,juice),0);assert.ok(s.money>=money+160);
});
test('live and offline crafting use identical production, actual deliveries and queue completion',()=>{
 const a=fixture(2000);a.money=1000;a.workshop.setAllocations('venus',{[apple]:20,[berry]:20});a.workshop.setPolicy(apple,'store');a.workshop.setPolicy(berry,'store');a.workshop.setTarget(juice,80);a.workshop.enqueue('crafted:strawberry-puree',10);a.advance(51.25);const saved=captureCosmicSave(a,100000);validateCosmicSave(saved);const b=new CosmicSimulation();
 a.advance(3600.5);const report=restoreCosmicSave(b,saved,3700500);assert.deepEqual(b.capture(),a.capture());assert.ok(report.earned>0);assert.ok(b.crafting.crafted>0);
 const checkpoint=captureCosmicSave(b,3700500);const c=new CosmicSimulation();restoreCosmicSave(c,checkpoint,3700500);assert.deepEqual(c.capture(),b.capture());
});
test('legacy Build 5 saves gain empty inventories, while invalid crafting state is rejected',()=>{
 const legacy=captureCosmicSave(fixture(),1000);delete legacy.state.crafting;delete legacy.state.legacyFeatures;const s=new CosmicSimulation();restoreCosmicSave(s,legacy,1000);assert.equal(s.crafting.unlocked,true);assert.deepEqual(s.crafting.inventory,{});
 const save=captureCosmicSave(fixture(700));for(const alter of [x=>x.crafting.inventory[apple]={quantity:-1,value:1},x=>x.crafting.allocations.venus={[apple]:101},x=>x.crafting.targets[juice]=-1,x=>x.crafting.queue.push({id:1,recipe:juice,batches:1,status:'running',startedAt:0,endsAt:2,value:0}),x=>x.crafting.policies['crafted:corporate-fruit-crate']={mode:'store',target:0}]){const bad=structuredClone(save);alter(bad.state);assert.throws(()=>validateCosmicSave(bad));}
});
test('later manufacturing and ten-world saves are archived safely while restoring the Build 5 roster',()=>{
 const s=fixture(500),file=captureCosmicSave(s,1000);file.state.manufacturing={tokens:37,orders:[{id:5}],inventory:{old:10}};delete file.state.crafting;const loaded=validateCosmicSave(file);assert.equal(loaded.state.legacyFeatures.sourceState.manufacturing.tokens,37);assert.equal(loaded.state.manufacturing,undefined);assert.equal(loaded.state.money,file.state.money);
 const modern=structuredClone(file);modern.state.worldLayoutVersion=4;modern.state.retired={state:s.capture()};const ids=['venus','aurora','mars','elysium','europa','vegetable','alien','mineral','vitarion','asterelle'];modern.state.planets=Object.fromEntries(ids.map(id=>[id,s.planets[id]??{owned:false,ships:[],departments:{test:{value:1,stock:[]}}}]));modern.state.universe1={version:1};const result=validateCosmicSave(modern);assert.equal(Object.keys(result.state.planets).length,30);assert.equal(result.state.planets.venus.departments.fruit.value,500);assert.equal(result.state.legacyFeatures.sourceState.worldLayoutVersion,4);assert.deepEqual(modern.state.manufacturing,file.state.manufacturing);
 const copy=new CosmicSimulation();restoreCosmicSave(copy,result,1000);const storeValues=new Map();const store=createCosmicStore({getItem:k=>storeValues.get(k)??null,setItem:(k,v)=>storeValues.set(k,v)});store.write(copy);assert.equal(store.load().state.legacyFeatures.sourceState.manufacturing.tokens,37);
});

test('large inventory lots prorate book values without intermediate overflow',()=>{
 const inventory={};assert.equal(addMaterial(inventory,apple,1e30,1e290),true);const value=consumeMaterials(inventory,[{id:apple,quantity:1e29}]);assert.ok(Number.isFinite(value));near(value,1e289);near(inventory[apple].quantity,9e29);near(inventory[apple].value,9e289);
});
test('reserved cargo preserves the existing additive boost basis without paying or repricing it twice',()=>{
 const s=fixture();s.money=0;s.workshop.setPolicy(apple,'store');s.grantBoosts('crafting-boost',{rush:1});s.activateBoost('rush');
 assert.equal(s.workshop.receive({items:[{department:'fruit',productId:'apple',quantity:10,value:200,unboostedValue:100}]},'venus'),0);
 assert.equal(s.crafting.inventory[apple].value,400);s.advance(301);const before=s.money;assert.equal(s.workshop.sell(apple,10),true);near(s.money-before,400);assert.equal(held(s.crafting.inventory,apple),0);
 assert.equal(s.workshop.sell(apple,10),false);
});
test('all thirty planets have reachable local material bands, preserving cash costs and the money-only ranges',()=>{
 const s=fixture(10000),baseline=new CosmicSimulation({materialUpgrades:false});
 s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe).map(t=>t.id);
 for(const p of planets){
  ownWorld(s,p.id);ownWorld(baseline,p.id);const bands=materialBandsForPlanet(p.id);assert.equal(bands.length,C.bands.length);
  for(const band of bands){
   s.planets[p.id].departments[p.department].value=band.from-1;
   baseline.planets[p.id].departments[p.department].value=band.from-1;
   const q=s.quote(p.id,p.department,'level');assert.deepEqual(q.materials,band.materials);assert.equal(q.cost,baseline.quote(p.id,p.department,'level').cost);
   for(const need of q.requirements){assert.equal(need.accessible,true,`${p.name}: ${need.id}`);assert.ok(need.quantity>=1);if(p.id!==C.planet)assert.equal((RAW_MATERIALS[need.id]??byId[need.id]).planetId,p.id);}
  }
  for(const level of [1,bands[0].from-2,10000]){s.planets[p.id].departments[p.department].value=level;assert.deepEqual(s.quote(p.id,p.department,'level').materials,[]);}
  assert.deepEqual(s.quote(p.id,p.department,'packaging').materials??[],[]);
 }
 assert.deepEqual(materialBandsForPlanet('invalid'),[]);
});

test('other planets spend multiple local materials and cash atomically, including bulk band transitions',()=>{
 const s=fixture(3000);ownWorld(s,'aurora');const bands=materialBandsForPlanet('aurora');s.planets.aurora.departments.bakery.value=bands[6].to-1;
 s.crafting.researched=CRAFTING_RESEARCH.filter(t=>t.recipe).map(t=>t.id);
 const q=s.quote('aurora','bakery','level',10),need=new Map();for(const i of [...bands[6].materials,...Array.from({length:9},()=>bands[7].materials).flat()])need.set(i.id,(need.get(i.id)??0)+i.quantity);
 assert.deepEqual(new Map(q.materials.map(i=>[i.id,i.quantity])),need);
 for(const i of q.materials)stock(s,i.id,i.quantity);s.money=q.cost;const short=q.materials.at(-1);s.crafting.inventory[short.id].quantity--;
 const before=s.capture();assert.equal(s.buyUpgrade('aurora','bakery','level',10),false);assert.deepEqual(s.capture(),before);s.crafting.inventory[short.id].quantity++;
 assert.equal(s.buyUpgrade('aurora','bakery','level',10),true);assert.equal(s.planets.aurora.departments.bakery.value,bands[6].to+9);assert.equal(s.money,0);for(const i of q.materials)assert.equal(held(s.crafting.inventory,i.id),0);
});

test('other planets explain the global inventory unlock rather than requiring an already known product',()=>{
 const s=new CosmicSimulation();ownWorld(s,'aurora');s.planets.aurora.departments.bakery.value=500;s.money=1e100;
 const q=s.quote('aurora','bakery','level');assert.equal(q.canBuy,false);assert.equal(q.reason,`Unlock inventory at Verdara Level ${C.unlockLevel}`);assert.equal(s.buyUpgrade('aurora','bakery','level'),false);
});

test('local material production survives saves and offline shipping, and can buy levels after Earth delivery',()=>{
 const a=fixture();ownWorld(a,'aurora');a.planets.aurora.departments.bakery.value=500;const id=materialBandsForPlanet('aurora')[0].materials[0].id;
 a.workshop.selectProduct('aurora',id);a.workshop.setPolicy(id,'store');a.advance(3);assert.equal(held(a.crafting.inventory,id),0);
 const file=captureCosmicSave(a,1000),b=new CosmicSimulation();a.advance(600);restoreCosmicSave(b,file,601000);assert.deepEqual(a.capture(),b.capture());assert.ok(held(b.crafting.inventory,id)>=3);assert.equal(b.buyUpgrade('aurora','bakery','level'),true);assert.equal(b.planets.aurora.departments.bakery.value,501);
});

test('quick product selection changes the primary illustration data and actual production, then resets to newest',()=>{
 const s=fixture();assert.equal(s.workshop.selectProduct('venus',apple),true);assert.equal(s.workshop.primaryProduct('venus').product.name,'Apple');assert.equal(s.workshop.primaryProduct('venus').share,100);assert.equal(s.productionPlan()[0].outputs.length,1);assert.equal(s.productionPlan()[0].outputs[0].product.id,'apple');
 const file=captureCosmicSave(s,1000),copy=new CosmicSimulation();restoreCosmicSave(copy,file,1000);assert.equal(copy.workshop.primaryProduct('venus').product.id,'apple');copy.workshop.reset('venus');assert.equal(copy.workshop.primaryProduct('venus').product.id,copy.product('venus','fruit').id);assert.equal(s.workshop.selectProduct('venus','product:meat:chicken-breast'),false);
 const locked=fixture(C.unlockLevel-1);assert.equal(locked.workshop.selectProduct('venus',apple),false);
});

test('master autosell stores every stream when off, then sells raw and crafted stock once when on',()=>{
 const s=fixture();s.money=0;assert.equal(s.workshop.toggleAllAutosell(false),true);
 assert.equal(s.workshop.receive({items:[{department:'fruit',productId:'apple',quantity:juiceInput*2,value:100,unboostedValue:100}]},'venus'),0);
 assert.equal(s.workshop.receive({items:[{department:'fruit',productId:'banana',quantity:5,value:50,unboostedValue:50}]},'venus'),0);
 assert.equal(s.workshop.enqueue(juice,1),true);s.advance(20);assert.equal(held(s.crafting.inventory,juice),8);assert.equal(held(s.crafting.inventory,apple),juiceInput);assert.equal(held(s.crafting.inventory,'product:fruit:banana'),5);assert.equal(s.workshop.autosellSummary().selling,0);
 const stored=Object.values(s.crafting.inventory).reduce((n,i)=>n+i.value,0),before=s.money;assert.equal(s.workshop.toggleAllAutosell(true),true);s.advance(1);near(s.money-before,stored);assert.deepEqual(s.crafting.inventory,{});const paid=s.money;s.advance(1);assert.equal(s.money,paid);assert.equal(s.workshop.autosellSummary().all,true);
});
test('individual autosell overrides the master; new raw and crafted unlocks inherit the master preference',()=>{
 const s=fixture();s.workshop.toggleAllAutosell(false);assert.equal(s.workshop.toggleAutosell(apple,true),true);assert.equal(s.workshop.autosellSummary().mixed,true);assert.equal(s.workshop.policy(juice).mode,'store');assert.equal(s.workshop.policy(apple).mode,'sell');
 s.planets.venus.departments.fruit.value=600;assert.equal(s.workshop.policy('crafted:strawberry-puree').mode,'store');assert.equal(s.workshop.policy('product:fruit:pomegranate').mode,'store');s.workshop.toggleAllAutosell(true);assert.equal(s.workshop.policy(apple).mode,'sell');assert.equal(s.workshop.policy('crafted:strawberry-puree').mode,'sell');
 assert.equal(s.workshop.toggleAutosell(apple,false),true);assert.equal(s.workshop.policy(apple).mode,'store');assert.equal(s.workshop.autosellSummary().mixed,true);assert.equal(s.workshop.toggleAutosell('not-a-resource',true),false);assert.equal(s.workshop.toggleAllAutosell('yes'),false);
});
test('legacy autosell defaults stay unchanged and excess targets are honored for already stored stock',()=>{
 const s=fixture();delete s.crafting.autosellDefault;assert.equal(s.workshop.policy(apple).mode,'sell');assert.equal(s.workshop.policy(juice).mode,'store');stock(s,apple,10,100);s.workshop.setPolicy(apple,'excess',4);s.money=0;s.advance(1);assert.equal(held(s.crafting.inventory,apple),4);assert.equal(s.money,60);s.advance(1);assert.equal(s.money,60);
 s.workshop.toggleAllAutosell(false);assert.equal(s.workshop.policy(apple).mode,'store');assert.equal(s.workshop.policy(apple).target,4);validateCosmicSave(captureCosmicSave(s));
});
test('global and individual autosell settings persist through save/offline crafting without duplicate payouts',()=>{
 const a=fixture(2000);a.money=0;a.workshop.toggleAllAutosell(false);a.workshop.setAllocations('venus',{[apple]:30});stock(a,apple,8,80);a.workshop.enqueue(juice,2);a.advance(7.25);const file=captureCosmicSave(a,1000),b=new CosmicSimulation();a.advance(600.5);restoreCosmicSave(b,file,601500);assert.deepEqual(b.capture(),a.capture());assert.equal(b.crafting.autosellDefault,false);assert.ok(held(b.crafting.inventory,juice)>0);assert.ok(held(b.crafting.inventory,apple)>0);
 b.workshop.toggleAllAutosell(true);const pending=captureCosmicSave(b,700000),c=new CosmicSimulation();restoreCosmicSave(c,pending,701000);const once=captureCosmicSave(c,701000),d=new CosmicSimulation();restoreCosmicSave(d,once,701000);assert.deepEqual(d.capture(),c.capture());assert.deepEqual(d.crafting.inventory,{});assert.equal(d.crafting.autosellDefault,true);
 const invalid=structuredClone(file);invalid.state.crafting.autosellDefault='sell';assert.throws(()=>validateCosmicSave(invalid));const locked=new CosmicSimulation();assert.equal(locked.workshop.toggleAllAutosell(false),false);
});

test('master remains mixed if individual overrides disagree with the future-item default',()=>{
 const s=fixture();s.workshop.toggleAllAutosell(false);for(const r of s.workshop.availableMaterials())s.workshop.toggleAutosell(r.id,true);assert.equal(s.workshop.autosellSummary().selling,s.workshop.autosellSummary().total);assert.equal(s.workshop.autosellSummary().all,false);assert.equal(s.workshop.autosellSummary().mixed,true);assert.equal(s.workshop.policy('crafted:strawberry-puree').mode,'store');
});
