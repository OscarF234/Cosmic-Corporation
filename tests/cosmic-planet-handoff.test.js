import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {planets,departmentById} from '../src/cosmic/data.js';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {planetFundingReference} from '../src/cosmic/planetPacing.js';
import {measureHandoff} from '../scripts/planet-handoff-check.mjs';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

test('every new world prices its first discovery against established income rather than starter prices',()=>{
    const s=new CosmicSimulation();
    for(const p of planets.slice(1)){
        let total=0;for(let level=1;level<10;level++)total+=s.upgradeCost(p.id,p.department,'value',level);
        const seconds=total/planetFundingReference(p.order);
        assert.ok(seconds>=69&&seconds<=71,`${p.name}: ${seconds}s`);
        assert.ok(Number.isFinite(s.upgradeCost(p.id,p.department,'value',10000)));
    }
});

test('a fresh company funds Hearthwyn with real deliveries and the guide alternates worlds immediately',()=>{
    const report=measureHandoff();
    const first=report.discoveries.find(e=>e.planet==='aurora');
    assert.ok(first.second-report.establishedAt>=60&&first.second-report.establishedAt<=150);
    assert.deepEqual(report.discoveries.filter(e=>e.second>=report.establishedAt).slice(0,3).map(e=>e.planet),['aurora','venus','aurora']);
    assert.equal(report.levels.hearthwyn,50);
    assert.ok(report.elapsed-report.establishedAt<600,'First three discoveries and a Verdara return fit a short session');
});

test('every newly owned world gets its introduction before optional research, packing or older-world lessons',()=>{
    const s=new CosmicSimulation({materialUpgrades:false});s.money=1e200;
    s.crafting.researched=CRAFTING_RESEARCH.map(t=>t.id);s.workshop.unlock(false);
    for(const p of planets){
        s.planets[p.id].owned=s.planets[p.id].departments[p.department].owned=true;
        if(p.order){
            assert.ok(s.network.purchase('curvature'));
            assert.equal(s.network.assign(s.logistics.ships.at(-1).id,{source:p.id,destination:'earth'}).ok,true);
            const goal=s.nextGoal(),main=goal.objective??goal;
            assert.equal(main.planetId,p.id,p.name);assert.equal(main.targetLevel,10,p.name);
        }
        s.planets[p.id].departments[p.department].value=1500;
        for(const product of departmentById[p.department].catalog.filter(x=>x.unlockLevel<=1500))s.remember(p.department,product.id);
    }
});

test('new planet quotes are stable through waiting, menu-independent wealth changes and save/load',()=>{
    const s=new CosmicSimulation();
    const quote=s.upgradeCost('aurora','bakery','value',1),packing=s.packagingOffer('aurora').cost;
    s.money=1e20;s.advance(61);
    assert.equal(s.upgradeCost('aurora','bakery','value',1),quote);
    assert.equal(s.packagingOffer('aurora').cost,packing);
    const saved=captureCosmicSave(s,1000000),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,1000000);
    assert.equal(copy.upgradeCost('aurora','bakery','value',1),quote);
    assert.deepEqual(copy.capture(),s.capture());
});
