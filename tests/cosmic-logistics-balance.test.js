import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets} from '../src/cosmic/data.js';
import {LOGISTICS,SHIP_TYPES,SUPPLIES} from '../src/cosmic/interplanetaryConfig.js';
import {LOGISTICS_RESEARCH} from '../src/cosmic/logisticsRecipes.js';
import {RESEARCH_PACING} from '../src/cosmic/researchProgression.js';
import {researchInvestment} from '../src/cosmic/researchBalance.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

test('fleet investments are fixed, type-specific and preserve an accessible first expansion ship',()=>{
    const sim=new CosmicSimulation(),before=sim.network.purchaseOffer('courier').cost;
    assert.ok(before>1000);
    sim.money=1e30;sim.planets.venus.departments.fruit.value=2000;
    assert.equal(sim.network.purchaseOffer('courier').cost,before,'cash and product levels do not inflate a quote');
    assert.ok(sim.network.purchase('tanker'));
    assert.equal(sim.network.purchaseOffer('courier').cost,before,'buying specialists does not tax courier purchases');
    assert.ok(sim.network.purchase('courier'));
    assert.ok(sim.network.purchaseOffer('courier').cost>before);
    assert.ok(sim.network.purchaseOffer('courier').cost<sim.planetOffer('aurora').cost);
    for(const type of Object.keys(SHIP_TYPES)) {
        assert.equal(sim.network.purchaseOffer(type,true).cost,Math.ceil(sim.network.purchaseOffer(type).cost*LOGISTICS.manufactureCashFraction));
    }
});

test('fleet upgrade costs escalate through progression while leaving existing ships and cargo intact',()=>{
    const sim=new CosmicSimulation(),ship=sim.logistics.ships[0],cost=sim.network.upgradeOffer(ship.id).cost;
    sim.advance(5);const flight=structuredClone(ship);
    sim.money=cost;assert.equal(sim.network.upgrade(ship.id),true);assert.equal(sim.money,0);
    for(const key of ['quantity','value','items','departedAt','arrivesAt'])assert.deepEqual(ship[key],flight[key]);
    assert.ok(sim.network.upgradeOffer(ship.id).cost>cost);
    ship.level=LOGISTICS.maxShipLevel;
    assert.equal(sim.network.upgradeOffer(ship.id).canBuy,false);
});

test('cold, liquid and heavy freight each reward the appropriate specialist',()=>{
    const sim=new CosmicSimulation();
    const throughput=(type,world)=>{const t=sim.network.transport({type,level:1,equipment:[],source:world,destination:'earth'});return t.capacity/t.interval;};
    assert.ok(throughput('reefer','mars')>throughput('hauler','mars'));
    assert.ok(throughput('tanker','europa')>throughput('hauler','europa'));
    const heavy=planets.find(p=>p.department==='furniture').id;
    assert.ok(throughput('hauler',heavy)>throughput('reefer',heavy));
    const courier={type:'courier',level:1,equipment:[],source:'mars',destination:'earth'};
    const standard=sim.network.transport(courier);
    assert.equal(standard.supported,false);
    assert.equal(sim.network.transport({...courier,equipment:['resistance']}).supported,false,'shielding is not refrigeration');
    assert.ok(sim.network.transport({...courier,equipment:['resistance']}).capacity>standard.capacity);
    assert.ok(sim.network.transport({...courier,equipment:['refrigeration']}).supported);
    assert.ok(standard.capacity>0,'imperfect equipment reduces efficiency without halting exports');
});

test('new requests are bounded and worthwhile, and both old and extended rewards survive reload',()=>{
    const sim=new CosmicSimulation();
    for(const p of planets){sim.planets[p.id].departments[p.department].value=10000;
        for(let cycle=0;cycle<12;cycle++){
            const d=sim.network.demandSpec(p.id,cycle);
            assert.ok(d.quantity>0&&d.quantity<=LOGISTICS.requestQuantityCap);
            assert.ok(d.duration>=3600&&d.duration<=7200);assert.ok(d.strength>=.2&&d.strength<=.4);
        }
    }
    // An in-progress request keeps its original price/reward after a balance update.
    const old=sim.network.ensureDemand('venus');Object.assign(old,{quantity:6000,duration:1800,strength:.15,materialId:SUPPLIES.water});
    const save=captureCosmicSave(sim,100000),copy=new CosmicSimulation();restoreCosmicSave(copy,save,100000);
    assert.equal(copy.network.demand('venus').quantity,6000);assert.equal(copy.network.demand('venus').duration,1800);
    sim.logistics.demands.venus.duration=7200;
    assert.doesNotThrow(()=>restoreCosmicSave(copy,captureCosmicSave(sim,100000),100000));
});

test('logistics research prices follow the staged workshop investment curve',async()=>{
    const {recipeResearchSeconds}=await import('../src/cosmic/progressionPressure.js');
    for(const tech of LOGISTICS_RESEARCH)assert.equal(tech.cost,Math.ceil(researchInvestment({world:0,level:tech.level,levels:6,seconds:recipeResearchSeconds(tech.level)})*RESEARCH_PACING.costFactor));
    assert.ok(LOGISTICS_RESEARCH[0].cost>=1e9);
    assert.ok(LOGISTICS_RESEARCH.at(-1).cost>LOGISTICS_RESEARCH[0].cost);
});
