import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {createTestMilestone} from '../src/cosmic/progressionTesting.js';
import {SUPPLIES,LOGISTICS} from '../src/cosmic/interplanetaryConfig.js';
import {fleetJobs,fleetJobKey} from '../src/cosmic/fleetJobs.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';

function setup(){const s=createTestMilestone(7);s.workshop.toggleAllAutosell(false);for(const ship of s.logistics.ships)if(!ship.parked)s.network.park(ship.id);s.advance(120);s.drainEvents();return s;}
function local(s,world,id,quantity,value=quantity){s.logistics.supplyInventory[world]??={};assert.equal(addMaterial(s.logistics.supplyInventory[world],id,quantity,value),true);}

test('Use consumes only supplies physically on the selected planet and activates one existing effect',()=>{
 const s=setup(),d=s.network.demand('venus',false),before=s.capture();
 addMaterial(s.crafting.inventory,d.materialId,d.quantity,50);const earthOnly=s.capture();
 assert.equal(s.network.useSupply('venus'),false);assert.deepEqual(s.capture(),earthOnly,'Earth inventory is not local stock');
 local(s,'elysium',d.materialId,d.quantity);assert.equal(s.network.useSupply('venus'),false,'Another planet cannot supply a use');
 local(s,'venus',d.materialId,d.quantity+5,100);const cash=s.money,earth=structuredClone(s.crafting.inventory);
 assert.equal(s.network.useSupply('venus'),true);assert.equal(s.network.supplyQuantity('venus',d.materialId),5);assert.equal(s.network.demand('venus').remaining,0);
 assert.equal(s.network.bonus('venus',d.kind),1+d.strength);assert.equal(s.network.demand('venus').bonusUntil,s.elapsed+d.duration);
 assert.equal(s.money,cash);assert.deepEqual(s.crafting.inventory,earth);
 const used=s.capture();assert.equal(s.network.useSupply('venus'),false);assert.deepEqual(s.capture(),used,'A second click cannot consume or reward twice');
 assert.equal(s.drainEvents().filter(e=>e.kind==='planetDemand').length,1);assert.ok(before.elapsed===s.elapsed);
});

test('locally produced raw supplies can be used and remove their exact quantity and stored value',()=>{
 const s=setup(),d=s.network.ensureDemand('europa');Object.assign(d,{materialId:SUPPLIES.water,quantity:10,delivered:0,completed:false});
 const product=s.planets.europa.departments.beverage;
 product.stock=[{productId:'bottled-water',quantity:15,value:150,unboostedValue:120}];
 assert.equal(s.network.useSupply('europa'),true);
 assert.equal(product.stock[0].quantity,5);assert.ok(Math.abs(product.stock[0].value-50)<1e-9);assert.ok(Math.abs(product.stock[0].unboostedValue-40)<1e-9);
 assert.equal(s.network.demand('europa').completed,true);assert.equal(s.network.supplyQuantity('europa',SUPPLIES.water),5);
});

test('real deliveries stock the planet without triggering a bonus; manual use consumes them once',()=>{
 const s=setup(),d=s.network.demand('venus',false),old=structuredClone(s.crafting.inventory[d.materialId]);
 s.crafting.inventory[d.materialId]={quantity:d.quantity,value:100};
 const offer=s.network.purchaseOffer('hauler');s.money=offer.cost;assert.equal(s.network.purchase('hauler'),true);assert.equal(s.money,0);
 const ship=s.logistics.ships.at(-1);assert.equal(s.network.assign(ship.id,{source:'earth',destination:'venus',mode:'supply',materialId:d.materialId}).ok,true);
 s.advance(600);
 assert.equal(s.network.supplyQuantity('venus',d.materialId),d.quantity);assert.equal(s.network.bonus('venus',d.kind),1);assert.equal(s.network.demand('venus').completed,false);
 assert.equal(s.crafting.inventory[d.materialId],undefined);assert.equal(s.money,0);
 assert.equal(s.network.useSupply('venus'),true);assert.equal(s.network.supplyQuantity('venus',d.materialId),0);
 assert.equal(s.network.useSupply('venus'),false);assert.ok(old);
 validateCosmicSave(captureCosmicSave(s));
});

test('local supply stocks and manual use survive saves, offline production and cycle refreshes',()=>{
 const a=setup(),d=a.network.demand('venus',false);local(a,'venus',d.materialId,d.quantity,75);
 const file=captureCosmicSave(a,100000),b=new CosmicSimulation();a.advance(600);restoreCosmicSave(b,file,700000);
 assert.deepEqual(b.capture(),a.capture());assert.equal(b.network.bonus('venus',d.kind),1);assert.equal(b.network.useSupply('venus'),true);
 const c=new CosmicSimulation();restoreCosmicSave(c,captureCosmicSave(b,700000),700000);assert.deepEqual(c.capture(),b.capture());assert.equal(c.network.useSupply('venus'),false);
 c.advance(LOGISTICS.demandCycle);assert.equal(c.network.bonus('venus',d.kind),1);validateCosmicSave(captureCosmicSave(c));
});

test('historical partial deliveries migrate to local stock once while completed bonuses stay spent',()=>{
 const a=setup(),d=a.network.ensureDemand('venus');Object.assign(d,{delivered:7,completed:false});
 const completed=a.network.ensureDemand('aurora');Object.assign(completed,{delivered:completed.quantity,completed:true,bonusUntil:a.elapsed+900,activeStrength:.3,activeKind:'capacity'});
 const file=captureCosmicSave(a,100000);delete file.state.logistics.localSupplyVersion;delete file.state.logistics.supplyInventory;
 const original=structuredClone(file),b=new CosmicSimulation();restoreCosmicSave(b,file,100000);
 assert.deepEqual(file,original);assert.equal(b.network.supplyQuantity('venus',d.materialId),7);assert.equal(b.network.supplyQuantity('aurora',completed.materialId),0);assert.equal(b.network.bonus('aurora','capacity'),1.3);
 const c=new CosmicSimulation();restoreCosmicSave(c,captureCosmicSave(b,100000),100000);assert.equal(c.network.supplyQuantity('venus',d.materialId),7);assert.deepEqual(c.capture(),b.capture());
});

test('invalid local inventory and supply versions fail validation',()=>{
 for(const alter of [s=>s.logistics.localSupplyVersion=99,s=>s.logistics.supplyInventory.venus={[SUPPLIES.fertilizer]:{quantity:-1,value:0}},s=>s.logistics.supplyInventory.venus={'made-up':{quantity:1,value:0}}]){
  const s=setup(),file=captureCosmicSave(s);alter(file.state);assert.throws(()=>validateCosmicSave(file));
 }
});

test('fractional shipment rounding never strands an otherwise complete supply batch',()=>{
 const s=setup(),d=s.network.demand('venus',false);local(s,'venus',d.materialId,d.quantity-1e-10,50);
 assert.equal(s.network.useSupply('venus'),true);assert.equal(s.network.supplyQuantity('venus',d.materialId),0);
 assert.equal(s.network.useSupply('venus'),false);
});

test('alternative crafted supplies can be shipped concurrently without sharing incoming reservations',()=>{
 const s=setup(),world='venus',current=s.network.demand(world,false);
 const ids=[current.materialId,SUPPLIES.filters],ships=[];
 assert.notEqual(ids[0],ids[1]);
 for(const id of ids){
  const d=s.network.supplyOffer(world,id);
  assert.ok(fleetJobs(s).some(job=>job.id===fleetJobKey({source:'earth',destination:world,mode:'supply',materialId:id})));
  s.crafting.inventory[id]={quantity:d.quantity,value:100};
  const offer=s.network.purchaseOffer('hauler');s.money=offer.cost;assert.equal(s.network.purchase('hauler'),true);
  const ship=s.logistics.ships.at(-1);ships.push(ship);
  assert.equal(s.network.assign(ship.id,{source:'earth',destination:world,mode:'supply',materialId:id}).ok,true);
 }
 s.advance(600);
 for(const id of ids){const d=s.network.supplyOffer(world,id);assert.equal(d.stocked,d.quantity);assert.equal(d.incoming,0);assert.equal(s.crafting.inventory[id],undefined);}
 assert.equal(s.money,0);assert.ok(ships.every(ship=>ship.quantity===0));
 const first=s.network.supplyOffer(world,ids[0]);assert.equal(s.network.useSupply(world,ids[1]),true);
 assert.equal(s.network.demand(world,false).completed,false,'Using another material does not spend the current request');
 assert.equal(s.network.useSupply(world,ids[0]),true);
 assert.equal(s.network.bonus(world,first.kind),1+first.strength,'Equivalent supply effects do not multiply');
 for(const id of ids){assert.equal(s.network.supplyQuantity(world,id),0);assert.equal(s.network.useSupply(world,id),false);}
 validateCosmicSave(captureCosmicSave(s));
});

test('alternative supply effects save, expire offline, and become usable again next cycle',()=>{
 const a=setup(),world='venus',id=SUPPLIES.filters,d=a.network.supplyOffer(world,id);
 local(a,world,id,d.quantity*2,100);assert.equal(a.network.useSupply(world,id),true);
 const file=captureCosmicSave(a,100000),b=new CosmicSimulation();
 a.advance(d.duration+1);restoreCosmicSave(b,file,file.savedAt+(d.duration+1)*1000);
 assert.deepEqual(b.capture(),a.capture());assert.equal(b.network.bonus(world,d.kind),1);assert.equal(b.network.useSupply(world,id),false);
 b.advance(LOGISTICS.demandCycle);const next=b.network.supplyOffer(world,id);
 local(b,world,id,next.quantity,50);assert.equal(b.network.useSupply(world,id),true);
 assert.equal(b.network.bonus(world,next.kind),1+next.strength);
 for(const mutate of [s=>s.logistics.supplyUses.venus[id].strength=-1,s=>s.logistics.supplyUses.venus[id].kind='money',s=>s.logistics.supplyUses.venus[id].cycle=Infinity]){
  const bad=captureCosmicSave(b);mutate(bad.state);assert.throws(()=>validateCosmicSave(bad));
 }
});

test('Cargo Frames and the remaining crafted supplies are usable and saveable on every established planet',()=>{
 const s=setup(),world='venus';
 for(const material of Object.values(SUPPLIES).filter(id=>id.startsWith('crafted:'))){
  const d=s.network.supplyOffer(world,material);assert.ok(d);
  local(s,world,material,d.quantity+1,100);
  assert.equal(s.network.useSupply(world,material),true,material);
  assert.equal(s.network.supplyQuantity(world,material),1);
  assert.equal(s.network.useSupply(world,material),false);
 }
 const file=captureCosmicSave(s),copy=new CosmicSimulation();restoreCosmicSave(copy,file,file.savedAt);
 assert.deepEqual(copy.capture(),s.capture());
 assert.ok(fleetJobs(copy).every(job=>job.route.materialId!==SUPPLIES.frames||job.route.destination!==world),'Used supplies cannot start another batch this cycle');
});
