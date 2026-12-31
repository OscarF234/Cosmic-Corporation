import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {createTestMilestone} from '../src/cosmic/progressionTesting.js';
import {SUPPLIES} from '../src/cosmic/interplanetaryConfig.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';

const route=world=>({source:world,destination:'earth',mode:'export',materialId:null});
function setup(){
    const s=new CosmicSimulation();s.money=1e12;
    for(const id of ['aurora','cinder']){s.planets[id].owned=true;Object.values(s.planets[id].departments)[0].owned=true;}
    return s;
}
const flight=s=>Object.fromEntries(['source','destination','planetId','mode','materialId','items','quantity','value','departedAt','arrivesAt','availableAt'].map(k=>[k,structuredClone(s[k])]));

test('an outbound ship completes its original delivery and return before changing routes',()=>{
    const s=setup(),ship=s.logistics.ships[0];s.advance(5);assert.equal(ship.state,'outbound');
    const before=flight(ship),money=s.money,earned=s.stats.earned;
    assert.deepEqual(s.network.assign(ship.id,route('aurora')),{ok:true,queued:true});
    assert.deepEqual(flight(ship),before);assert.equal(s.planets.aurora.ships.length,0);
    validateCosmicSave(captureCosmicSave(s));
    s.advance(ship.arrivesAt-s.elapsed);
    assert.equal(s.money,money+before.value);assert.equal(s.stats.earned,earned+before.value);
    assert.equal(ship.state,'returning');assert.equal(ship.source,'venus');
    const back=ship.arrivesAt;s.advance(back-s.elapsed-1);assert.equal(ship.source,'venus');
    s.advance(1);assert.equal(ship.source,'aurora');assert.equal(ship.state,'loading');
    assert.equal(ship.pendingRoute,undefined);assert.equal(ship.availableAt,s.elapsed+300);
    assert.equal(s.planets.venus.ships.length,0);assert.equal(s.planets.aurora.ships.length,1);
    assert.equal(s.stats.earned,earned+before.value,'Switching an empty returned ship creates no extra payment');
    s.advance(1);assert.equal(ship.state,'outbound');assert.ok(ship.items.every(i=>i.department==='bakery'));
    validateCosmicSave(captureCosmicSave(s));
});

test('returning ships accept replaceable and cancellable plans without changing the current trip',()=>{
    const s=setup(),ship=s.logistics.ships[0];s.advance(10);assert.equal(ship.state,'returning');
    const before=flight(ship);
    assert.ok(s.network.assign(ship.id,route('aurora')).queued);
    assert.equal(s.network.assign(ship.id,route('aurora')).ok,false);
    assert.ok(s.network.assign(ship.id,route('cinder')).queued);
    assert.equal(ship.pendingRoute.source,'cinder');assert.deepEqual(flight(ship),before);
    assert.equal(s.network.cancelPending(ship.id),true);assert.equal(ship.pendingRoute,undefined);
    assert.equal(s.network.cancelPending(ship.id),false);
    s.advance(20);assert.equal(ship.source,'venus');assert.equal(s.logistics.ships.length,1);
});

test('a queued ship waits at its original dock until cooldown expires, without another old departure',()=>{
    const s=setup();s.network.purchase('courier');const ship=s.logistics.ships.at(-1);
    assert.equal(s.network.assign(ship.id,route('aurora')).queued,false);assert.equal(ship.availableAt,300);
    s.advance(1);assert.equal(ship.state,'outbound');
    assert.equal(s.network.assign(ship.id,route('venus')).queued,true);assert.equal(ship.availableAt,300);
    s.advance(100);assert.equal(ship.state,'loading');assert.equal(ship.source,'aurora');
    assert.equal(ship.quantity,0);assert.equal(s.network.assign(ship.id,route('cinder')).queued,true);
    assert.equal(ship.availableAt,300,'Editing a pending plan does not restart the active cooldown');
    s.advance(198);assert.equal(ship.source,'aurora');s.advance(1);
    assert.equal(ship.source,'cinder');assert.equal(ship.availableAt,600);assert.equal(ship.pendingRoute,undefined);
    validateCosmicSave(captureCosmicSave(s));
});

test('release can be queued in flight, preserves the sale, and returns exactly one ship to the fleet',()=>{
    const s=setup(),ship=s.logistics.ships[0];s.advance(5);const cargo=ship.value,money=s.money;
    assert.equal(s.network.unassign(ship.id),true);assert.equal(s.network.unassign(ship.id),false);
    assert.equal(ship.source,'venus');assert.equal(ship.pendingRoute.source,null);
    s.advance(20);assert.equal(ship.source,null);assert.equal(ship.destination,null);
    assert.equal(ship.state,'loading');assert.equal(ship.items.length,0);assert.equal(ship.pendingRoute,undefined);
    assert.equal(s.logistics.ships.length,1);assert.equal(s.planets.venus.ships.length,0);
    assert.equal(s.money,money+cargo);validateCosmicSave(captureCosmicSave(s));
});

test('queued supply-to-export changes deliver the original resource to its original request',()=>{
    const s=createTestMilestone(7);s.money=1e60;
    const demand=s.network.demand('venus');s.logistics.demands.venus.materialId=SUPPLIES.fertilizer;
    s.workshop.setPolicy(SUPPLIES.fertilizer,'store');
    assert.ok(s.network.purchase('tanker'));const ship=s.logistics.ships.at(-1);
    assert.ok(s.network.assign(ship.id,{source:'earth',destination:'venus',mode:'supply',materialId:SUPPLIES.fertilizer}).ok);
    s.advance(1);assert.equal(ship.state,'outbound');const before=flight(ship),delivered=demand.delivered;
    assert.ok(s.network.assign(ship.id,route('aurora')).queued);assert.deepEqual(flight(ship),before);
    s.advance(ship.arrivesAt-s.elapsed);
    assert.equal(s.network.demand('venus').delivered,Math.min(demand.quantity,delivered+before.quantity));
    assert.equal(ship.state,'returning');assert.equal(ship.mode,'supply');assert.equal(ship.source,'earth');
    s.advance(ship.availableAt-s.elapsed);assert.equal(ship.source,'aurora');assert.equal(ship.mode,'export');assert.equal(ship.materialId,null);
    validateCosmicSave(captureCosmicSave(s));
});

test('queued assignments survive loading and give identical live and offline progression, including fleet rewards',()=>{
    const a=setup();a.network.purchase('courier');const ship=a.logistics.ships.at(-1);
    a.network.assign(ship.id,route('aurora'));a.advance(1.25);a.network.assign(ship.id,route('venus'));
    const save=captureCosmicSave(a,1000000),b=new CosmicSimulation();restoreCosmicSave(b,save,1000000);
    assert.deepEqual(b.logistics,a.logistics);a.advance(650);
    for(let n=0;n<2600;n++)b.advance(.25);
    assert.deepEqual(a.capture(),b.capture());assert.ok(a.questClaims.includes('venus:fleet'));
    assert.equal(a.logistics.ships.at(-1).source,'venus');validateCosmicSave(captureCosmicSave(a));
});

test('invalid queued locations, cargo, equipment and unexpected fields are rejected without damaging old saves',()=>{
    const s=setup();s.advance(5);s.network.assign(1,route('aurora'));
    assert.doesNotThrow(()=>validateCosmicSave(captureCosmicSave(s)));
    for(const bad of [null,[],{...route('aurora'),destination:'unknown'}, {...route('aurora'),mode:'invalid'},
        {...route('aurora'),quantity:5},{source:'earth',destination:'venus',mode:'supply',materialId:SUPPLIES.water}]){
        const save=captureCosmicSave(s);save.state.logistics.ships[0].pendingRoute=bad;
        save.state.planets.venus.ships[0].pendingRoute=bad;
        assert.throws(()=>validateCosmicSave(save));
    }
    s.network.cancelPending(1);assert.doesNotThrow(()=>validateCosmicSave(captureCosmicSave(s)));
});
