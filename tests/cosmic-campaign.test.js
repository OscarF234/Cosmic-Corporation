import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, research } from '../src/cosmic/data.js';
import { ECONOMY, milestoneMultiplier } from '../src/cosmic/economyConfig.js';
import { runIdleStrategy, profiles } from '../scripts/idle-economy.mjs';

test('cash cannot skip the preceding industry, but expansion never requires all fifty products',()=>{
    const s=new CosmicSimulation({materialUpgrades:false});s.money=1e60;assert.equal(s.buyPlanet('aurora'),false);
    assert.equal(ECONOMY.expansion.firstPlanetLevel,300);
    assert.ok(s.planetOffer('aurora').requirement.includes('Fresh Picks Lv 300'));
    while(s.planets.venus.departments.fruit.value<300)assert.equal(s.buyUpgrade('venus','fruit','level'),true);
    assert.equal(s.buyPlanet('aurora'),true);
    assert.ok(s.discoveries.filter(k=>k.startsWith('fruit:')).length<50);
    assert.deepEqual(Object.keys(s.planets.aurora.departments),['bakery']);assert.equal(s.buyDepartment('venus','bakery'),false);
});
test('milestones stack multiplicatively, are automatic and never reprice manufactured inventory',()=>{
    assert.equal(milestoneMultiplier(49),1);assert.equal(milestoneMultiplier(50),2);assert.equal(milestoneMultiplier(100),5);assert.equal(milestoneMultiplier(200),10);assert.equal(milestoneMultiplier(1000),100);
    const s=new CosmicSimulation();s.money=1e12;s.advance(4);const cargo=structuredClone(s.cargo),stock=structuredClone(s.planets.venus.departments.fruit.stock);
    s.buyUpgrade('venus','fruit','level',100);assert.deepEqual(s.cargo,cargo);assert.deepEqual(s.planets.venus.departments.fruit.stock,stock);
    assert.equal(s.drainEvents().filter(e=>e.kind==='breakthrough').length,1);assert.equal(s.buyBreakthrough('venus','fruit'),false);
});
test('Efficiency is optional while Product Level improves both value and baseline manufacturing',()=>{
    const s=new CosmicSimulation(),rate=s.rate('venus','fruit');s.money=1e8;s.buyUpgrade('venus','fruit','level',100);
    assert.ok(s.rate('venus','fruit')>rate);assert.equal(s.planets.venus.departments.fruit.speed,1);
    const preview=s.upgradeOffer('venus','fruit','efficiency');s.buyUpgrade('venus','fruit','efficiency');assert.equal(s.rate('venus','fruit'),preview.after);
});
test('fictional names, system assignments, thresholds and unlock prices are configuration-driven',()=>{
    assert.equal(new Set(planets.map(p=>p.system)).size,10);assert.ok(planets.every(p=>p.name!=='Mars'&&p.name!=='Venus'&&p.name!=='Europa'));
    for(let i=1;i<planets.length;i++)assert.ok(planets[i].cost>planets[i-1].cost);
    assert.equal(planets[0].department,'fruit');assert.equal(ECONOMY.prestige.minimumWorlds,9);
});
test('idle, casual and active strategy probes produce bounded, deterministic progression diagnostics',()=>{
    for(const profile of profiles.filter(p=>p!=='passive')) {
        const r=runIdleStrategy({profile,hours:.5,prestige:false});
        assert.ok(r.purchaseDecisions>0);assert.ok(r.timeline.filter(e=>e.kind==='product').length>=2,profile);
        assert.ok(Number.isFinite(r.final.income)&&r.final.income>0);
        assert.ok(r.peakWorlds<=(['boosts','stacked'].includes(profile)?5:4),profile);
        assert.ok(r.snapshots.every(s=>s.income>=0));
    }
    const a=runIdleStrategy({profile:'active',hours:.05}),b=runIdleStrategy({profile:'active',hours:.05});assert.deepEqual(a,b);
});
