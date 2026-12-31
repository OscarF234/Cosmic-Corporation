import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets} from '../src/cosmic/data.js';
import {SHIP_TYPES,SHIP_ROLES,SUPPLIES,shipCargoTypes} from '../src/cosmic/interplanetaryConfig.js';
import {fleetJobs,fleetJobReason,supplySources} from '../src/cosmic/fleetJobs.js';
import {createTestMilestone} from '../src/cosmic/progressionTesting.js';
import {captureCosmicSave,validateCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

const vessel=(type,materialId,extra={})=>({type,level:1,equipment:[],source:'earth',destination:'venus',mode:'supply',materialId,...extra});

test('all five hull classes have specific cargo examples and real capabilities',()=>{
 assert.equal(Object.keys(SHIP_TYPES).length,5);
 for(const type of Object.keys(SHIP_TYPES)){
  assert.ok(SHIP_ROLES[type].title);assert.ok(SHIP_ROLES[type].cargo.length>20);assert.ok(SHIP_ROLES[type].ability.length>20);
 }
 assert.deepEqual(shipCargoTypes(vessel('courier')),['dry','fragile']);
 assert.ok(shipCargoTypes(vessel('tanker')).includes('liquid'));
 assert.ok(shipCargoTypes(vessel('reefer')).includes('cold'));
 assert.ok(shipCargoTypes(vessel('hauler')).includes('heavy'));
 assert.equal(shipCargoTypes(vessel('curvature')).length,5);
});

test('liquid tankers and heavy haulers benefit from the material carried, not the destination climate',()=>{
 const s=new CosmicSimulation();
 for(const material of [SUPPLIES.water,SUPPLIES.cooling,SUPPLIES.fuel]){
  assert.equal(s.network.transport(vessel('tanker',material)).supported,true);
  assert.equal(s.network.transport(vessel('courier',material)).supported,false);
 }
 for(const material of [SUPPLIES.frames,SUPPLIES.alloy,SUPPLIES.hull,SUPPLIES.insulation]){
  assert.equal(s.network.transport(vessel('hauler',material)).supported,true);
  assert.equal(s.network.transport(vessel('courier',material)).supported,false);
 }
 for(const material of [SUPPLIES.fertilizer,SUPPLIES.filters,SUPPLIES.circuits])assert.equal(s.network.transport(vessel('courier',material)).supported,true);
});

test('cold-chain hulls protect meat and frozen exports; manual refits remain useful',()=>{
 const s=new CosmicSimulation();
 for(const source of ['mars','glacia']){
  const route={source,destination:'earth',mode:'export'};
  assert.equal(s.network.transport(vessel('reefer',null,route)).supported,true);
  assert.equal(s.network.transport(vessel('courier',null,route)).supported,false);
  assert.equal(s.network.transport(vessel('courier',null,{...route,equipment:['refrigeration']})).supported,true);
 }
 assert.ok(shipCargoTypes(vessel('courier',null,{equipment:['water']})).includes('liquid'));
});

test('job choices use real owned planets and accessible requests and never reserve or allocate goods',()=>{
 const s=createTestMilestone(7),before=s.capture(),jobs=fleetJobs(s);
 assert.equal(jobs.filter(j=>j.route.mode==='export').length,9);
 assert.ok(jobs.some(j=>j.route.mode==='supply'));
 assert.ok(jobs.every(j=>s.planets[j.route.source]?.owned||j.route.source==='earth'));
 assert.ok(jobs.filter(j=>j.route.mode==='supply').every(j=>s.workshop.accessible(j.route.materialId)));
 assert.deepEqual(s.capture(),before);
 assert.deepEqual(supplySources(s,SUPPLIES.water,'mars'),['earth','europa']);
 assert.deepEqual(supplySources(s,SUPPLIES.fertilizer,'venus'),['earth']);
});

test('job checks enforce tank equipment and distant propulsion without changing fleet state',()=>{
 const s=createTestMilestone(7),courier=s.logistics.ships[0];
 s.logistics.demands.mars.materialId=SUPPLIES.water;
 const water={source:'earth',destination:'mars',mode:'supply',materialId:SUPPLIES.water};
 assert.match(fleetJobReason(s,courier,water),/water tanks|water tanker/i);
 const equipped={...courier,equipment:['water']};assert.equal(fleetJobReason(s,equipped,water),'');
 const distant=planets[15];s.planets[distant.id].owned=s.planets[distant.id].departments[distant.department].owned=true;
 const route={source:distant.id,destination:'earth',mode:'export',materialId:null};
 assert.match(fleetJobReason(s,courier,route),/curvature/i);
 assert.equal(fleetJobReason(s,{...courier,type:'curvature'},route),'');
});

test('existing ships, queued jobs and real cargo reload unchanged under the cargo-role definitions',()=>{
 const a=createTestMilestone(7);a.network.assign(a.logistics.ships[0].id,{source:'aurora',destination:'earth'});
 const file=captureCosmicSave(a,100000),b=new CosmicSimulation();validateCosmicSave(file);restoreCosmicSave(b,file,file.savedAt);
 assert.deepEqual(b.capture(),a.capture());a.advance(600);b.advance(600);
 assert.deepEqual(b.capture(),a.capture());validateCosmicSave(captureCosmicSave(b));
});
