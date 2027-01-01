import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets} from '../src/cosmic/data.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {LOGISTICS,planetIdentity,SUPPLIES} from '../src/cosmic/interplanetaryConfig.js';
import {LOGISTICS_RECIPES} from '../src/cosmic/logisticsRecipes.js';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';

function developed(){
    const sim=new CosmicSimulation();sim.money=1e12;
    for(const p of planets.slice(0,9)){sim.planets[p.id].owned=true;const d=sim.planets[p.id].departments[p.department];d.owned=true;d.value=4000;}
    sim.crafting.unlocked=true;sim.crafting.researched=CRAFTING_RESEARCH.map(t=>t.id);return sim;
}
test('new worlds grant no ships; ships are purchased once and exclusively assigned',()=>{
    const sim=new CosmicSimulation();sim.money=1e12;sim.planets.venus.departments.fruit.value=10000;
    assert.equal(sim.buyPlanet('aurora'),true);assert.equal(sim.logistics.ships.length,1);assert.equal(sim.planets.aurora.ships.length,0);
    assert.equal(sim.network.purchase('courier'),true);const ship=sim.logistics.ships.at(-1);
    assert.equal(sim.network.assign(ship.id,{source:'aurora',destination:'earth'}).ok,true);
    assert.equal(sim.network.assign(ship.id,{source:'venus',destination:'earth'}).queued,true);
    assert.equal(ship.source,'aurora');assert.equal(ship.pendingRoute.source,'venus');
    assert.equal(sim.planets.aurora.ships.filter(s=>s.id===ship.id).length,1);
    sim.advance(300);assert.equal(ship.source,'venus');assert.equal(ship.pendingRoute,undefined);assert.equal(ship.availableAt,600);
});
test('supply deliveries consume real cargo, activate one optional bonus and pay no fake cash',()=>{
    const sim=developed();sim.network.unassign(sim.logistics.ships[0].id);
    const demand=sim.network.demand('venus');assert.equal(demand.materialId,SUPPLIES.fertilizer);
    assert.equal(addMaterial(sim.crafting.inventory,demand.materialId,demand.quantity,100),true);
    sim.money=sim.network.purchaseOffer('hauler').cost;assert.equal(sim.network.purchase('hauler'),true);const ship=sim.logistics.ships.at(-1);
    assert.equal(sim.network.assign(ship.id,{source:'earth',destination:'venus',mode:'supply',materialId:demand.materialId}).ok,true);
    const cash=sim.money;sim.advance(600);
    assert.equal(sim.network.demand('venus').completed,false);assert.equal(sim.network.bonus('venus','production'),1);
    assert.equal(sim.network.supplyQuantity('venus',demand.materialId),demand.quantity);assert.equal(sim.network.useSupply('venus'),true);
    const after=sim.network.demand('venus');assert.equal(after.completed,true);assert.equal(after.delivered,demand.quantity);
    assert.ok(sim.network.bonus('venus','production')>1);assert.equal(sim.money,cash);assert.equal(sim.stats.earned,0);
    const deliveredEvents=sim.drainEvents().filter(e=>e.kind==='planetDemand');assert.equal(deliveredEvents.length,1);
    sim.advance(after.bonusUntil-sim.elapsed);assert.equal(sim.network.bonus('venus','production'),1);
});
test('direct planet-to-planet water routes require compatible equipment and never duplicate inventory',()=>{
    const sim=developed();sim.network.purchase('courier');const ship=sim.logistics.ships.at(-1);
    const route={source:'europa',destination:'mars',mode:'supply',materialId:SUPPLIES.water};
    assert.match(sim.network.assign(ship.id,route).reason,/water/i);
    addMaterial(sim.crafting.inventory,SUPPLIES.filters,4,10);sim.money=sim.network.refitOffer(ship.id,'water').cost;assert.equal(sim.network.refit(ship.id,'water'),true);assert.equal(sim.money,0);
    assert.equal(sim.network.assign(ship.id,route).ok,true);
    const demand=sim.network.demand('mars');sim.logistics.demands.mars.materialId=SUPPLIES.water;
    sim.workshop.setAllocations('europa',{[SUPPLIES.water]:100});sim.advance(1200);
    assert.equal(sim.network.useSupply('mars'),true);assert.equal(sim.network.demand('mars').completed,true);
    assert.ok(sim.stats.delivered<=sim.stats.shipped);assert.ok(sim.stats.shipped<=sim.stats.produced);
    assert.equal(sim.network.demand('mars').quantity,demand.quantity);
});
test('demand forecasts and in-flight cargo survive saves, offline and partitioned ticks',()=>{
    const a=developed();a.advance(7);const save=captureCosmicSave(a,100000);
    const b=new CosmicSimulation();restoreCosmicSave(b,save,100000);
    assert.deepEqual(b.logistics,a.logistics);
    a.advance(120);for(let i=0;i<240;i++)b.advance(.5);
    assert.deepEqual(b.capture(),a.capture());
    assert.deepEqual(b.network.demand('venus').next,a.network.demand('venus').next);
    assert.doesNotThrow(()=>validateCosmicSave(captureCosmicSave(b,100000)));
});
test('legacy ships, stock and money migrate without creating or losing cargo',()=>{
    const original=new CosmicSimulation();original.advance(5);const save=captureCosmicSave(original,0);
    delete save.state.logistics;
    const migrated=new CosmicSimulation();restoreCosmicSave(migrated,save,0);
    assert.equal(migrated.money,original.money);assert.equal(migrated.logistics.ships.length,original.logistics.ships.length);
    assert.deepEqual(migrated.logistics.ships[0].items,original.logistics.ships[0].items);
    assert.doesNotThrow(()=>validateCosmicSave(captureCosmicSave(migrated,0)));
});
test('invalid duplicate vessel assignments are rejected by save validation',()=>{
    const sim=new CosmicSimulation(),save=captureCosmicSave(sim,0);
    save.state.logistics.ships.push({...save.state.logistics.ships[0]});
    assert.throws(()=>validateCosmicSave(save));
});
test('all new recipes have practical uses, valid research and bounded crafting times',()=>{
    assert.equal(LOGISTICS.demandCycle,14400);assert.equal(LOGISTICS.reassignmentSeconds,300);
    for(const recipe of LOGISTICS_RECIPES){assert.ok(recipe.seconds>=5&&recipe.seconds<=300);assert.ok(recipe.purpose.length>20);assert.ok(CRAFTING_RESEARCH.some(t=>t.recipe===recipe.id));}
    assert.equal(new Set(planets.map(p=>planetIdentity(p).condition)).size,planets.length);
    assert.equal(planetIdentity(planets.find(p=>p.department==='meat')).key,'volcanic');
    assert.notEqual(planetIdentity(planets[0]).cargo,planetIdentity(planets.find(p=>p.department==='frost')).cargo);
});


test('parking lets a returning ship wait safely for a deliberate reassignment',()=>{
    const s=developed(),ship=s.logistics.ships[0];
    s.advance(5);assert.equal(ship.state,'outbound');
    assert.equal(s.network.park(ship.id),true);
    assert.equal(s.network.assign(ship.id,{source:'aurora',destination:'earth'}).queued,true);
    assert.equal(s.network.cancelPending(ship.id),true);
    s.advance(300);assert.equal(ship.state,'loading');assert.equal(ship.parked,true);
    assert.equal(s.network.assign(ship.id,{source:'aurora',destination:'earth'}).queued,false);
    assert.equal(ship.parked,false);assert.equal(ship.availableAt,s.elapsed+300);
    assert.equal(s.network.unassign(ship.id),true);assert.equal(ship.pendingRoute.source,null);
    s.advance(300);assert.equal(ship.source,null);assert.equal(ship.pendingRoute,undefined);
    assert.equal(s.planets.aurora.ships.length,0);validateCosmicSave(captureCosmicSave(s,0));
});

test('manufacturing and refits spend their exact cash and component costs once',()=>{
    const s=developed(),offer=s.network.purchaseOffer('tanker',true);
    for(const i of offer.materials)addMaterial(s.crafting.inventory,i.id,i.quantity,i.quantity);
    s.money=offer.cost;
    const cash=s.money,ships=s.logistics.ships.length;
    assert.equal(s.network.purchase('tanker',true),true);assert.equal(s.money,cash-offer.cost);
    assert.equal(s.logistics.ships.length,ships+1);
    for(const i of offer.materials)assert.equal(s.crafting.inventory[i.id],undefined);
    assert.equal(s.network.purchase('tanker',true),false);
    const ship=s.logistics.ships.at(-1),before=s.network.transport(ship);
    s.money=s.network.upgradeOffer(ship.id).cost;assert.equal(s.network.upgrade(ship.id),true);assert.equal(s.money,0);const after=s.network.transport(ship);
    assert.ok(after.capacity>before.capacity);assert.ok(after.seconds<=before.seconds);
    validateCosmicSave(captureCosmicSave(s,0));
});

test('distant new routes require curvature while legacy export routes retain their permit',()=>{
    const s=developed(),far=planets[15];s.planets[far.id].owned=true;s.planets[far.id].departments[far.department].owned=true;
    s.network.purchase('courier');const ship=s.logistics.ships.at(-1),route={source:far.id,destination:'earth'};
    assert.match(s.network.assign(ship.id,route).reason,/curvature/i);
    assert.equal(s.buyUpgrade(far.id,null,'fleet'),false,'The old transport API cannot bypass equipment gates');
    addMaterial(s.crafting.inventory,SUPPLIES.drive,2,20);s.money=s.network.refitOffer(ship.id,'curvature').cost;assert.equal(s.network.refit(ship.id,'curvature'),true);
    assert.equal(s.network.assign(ship.id,route).ok,true);
    const save=captureCosmicSave(new CosmicSimulation(),0);delete save.state.logistics;
    const world=save.state.planets[far.id];world.owned=true;world.departments[far.department].owned=true;
    world.ships=[{...structuredClone(save.state.planets.venus.ships[0]),id:2,planetId:far.id}];save.state.nextCargoId=3;
    const migrated=new CosmicSimulation();restoreCosmicSave(migrated,save,0);
    assert.equal(migrated.logistics.ships.at(-1).legacyPermit,true);
});

test('expired requests return real goods; full inventory holds cargo instead of deleting it',()=>{
    const s=developed(),ship=s.logistics.ships[0];
    s.network.unassign(ship.id);s.money=s.network.purchaseOffer('hauler').cost;assert.equal(s.network.purchase('hauler'),true);const supply=s.logistics.ships.at(-1),d=s.network.demand('venus');
    addMaterial(s.crafting.inventory,d.materialId,d.quantity,80);
    s.network.assign(supply.id,{source:'earth',destination:'venus',mode:'supply',materialId:d.materialId});
    s.advance(1);assert.equal(supply.state,'outbound');const aboard=supply.quantity,book=supply.value;
    s.logistics.demands.venus.cycle=-1;s.logistics.clockOffset=LOGISTICS.demandCycle;
    const full=1e30; s.crafting.inventory[d.materialId]={quantity:full,value:0};
    s.advance(supply.arrivesAt-s.elapsed);assert.equal(supply.state,'outbound');assert.equal(supply.quantity,aboard);
    delete s.crafting.inventory[d.materialId];s.advance(1);
    assert.equal(supply.state,'returning');assert.equal(s.crafting.inventory[d.materialId].quantity,aboard);
    assert.equal(s.crafting.inventory[d.materialId].value,book);assert.equal(s.stats.earned,0);
    validateCosmicSave(captureCosmicSave(s,0));
});

test('offline caps still advance real demand cycles and expire finite supply bonuses',()=>{
    const s=developed(),d=s.network.demand('venus');
    s.logistics.demands.venus.bonusUntil=600;s.logistics.demands.venus.activeStrength=d.strength;
    const save=captureCosmicSave(s,100000),copy=new CosmicSimulation();
    const receipt=restoreCosmicSave(copy,save,100000+2*86400000);
    assert.equal(receipt.seconds,86400);assert.equal(copy.logistics.clockOffset,86400);
    assert.equal(copy.network.demand('venus').cycle,12);assert.equal(copy.network.bonus('venus','production'),1);
    validateCosmicSave(captureCosmicSave(copy,100000+2*86400000));
});

test('packaging never rewrites fleet ownership or corrupts a world with zero assigned ships',()=>{
    const s=developed();s.network.unassign(s.logistics.ships[0].id);
    const count=s.logistics.ships.length;
    s.money=Math.max(s.money,s.packagingOffer('aurora').cost);
    assert.equal(s.buyPackaging('aurora'),true);assert.equal(s.planets.aurora.transport,1);
    assert.equal(s.logistics.ships.length,count);assert.equal(s.projected('aurora'),0);
    validateCosmicSave(captureCosmicSave(s,0));
});


test('every new component actually crafts and retains its generated illustration',async()=>{
    const {materialArtwork}=await import('../src/cosmic/materialArt.js');
    const {existsSync}=await import('node:fs');const s=developed();
    for(const recipe of LOGISTICS_RECIPES){
        for(const i of recipe.ingredients)addMaterial(s.crafting.inventory,i.id,i.quantity,2);
        const before=s.crafting.inventory[recipe.id]?.quantity??0;
        s.workshop.setPolicy(recipe.id,'store');assert.equal(s.workshop.enqueue(recipe.id),true,recipe.id);
        s.advance(s.workshop.seconds(recipe.id));
        assert.equal(s.crafting.inventory[recipe.id].quantity,before+recipe.output);
        const path=materialArtwork(recipe.id);assert.ok(path?.includes('crafted-logistics-v2'));
        assert.ok(existsSync(`public/${path.slice(2)}`),recipe.id);
    }
    validateCosmicSave(captureCosmicSave(s,0));
});

test('offline resource delivery, bonus activation and expiry match fine live ticks exactly',()=>{
    const live=developed();live.network.unassign(live.logistics.ships[0].id);
    const demand=live.network.demand('venus');addMaterial(live.crafting.inventory,demand.materialId,demand.quantity,10);
    live.network.purchase('hauler');live.network.assign(live.logistics.ships.at(-1).id,{source:'earth',destination:'venus',mode:'supply',materialId:demand.materialId});
    live.advance(2.25);const save=captureCosmicSave(live,100000),offline=new CosmicSimulation();
    const seconds=LOGISTICS.bonusSeconds.at(-1)+300.75;
    for(let n=0;n<seconds*4;n++)live.advance(.25,{emitEvents:false});
    restoreCosmicSave(offline,save,100000+seconds*1000);
    assert.deepEqual(offline.capture(),live.capture());assert.equal(offline.network.bonus('venus','production'),1);
});

test('existing corporate CURVATURE PROPULSION retains its freight capability',()=>{
    const s=developed();s.crafting.researched=s.crafting.researched.filter(id=>id!=='network-curvature');
    assert.equal(s.network.purchaseOffer('curvature').canBuy,false);
    s.researched.push('curvature');s.money=s.network.purchaseOffer('curvature').cost;assert.equal(s.workshop.researchComplete('network-curvature'),true);
    assert.equal(s.network.purchaseOffer('curvature').canBuy,true);
});


test('fleet goals measure assigned export ships, and malformed actions cannot corrupt saves',async()=>{
    const {goalProgress}=await import('../src/cosmic/goalProgress.js');const s=new CosmicSimulation();
    const goal={kind:'fleet',planetId:'venus',targetLevel:2};assert.equal(goalProgress(s,goal).fraction,.5);
    const snapshot=s.capture();assert.equal(s.network.purchase('__proto__'),false);
    assert.equal(s.network.assign(1,{source:'venus',destination:'earth',mode:'invalid'}).ok,false);
    assert.deepEqual(s.capture(),snapshot);validateCosmicSave(captureCosmicSave(s,0));
});
