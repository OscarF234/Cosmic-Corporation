import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { planets, departmentById } from '../src/cosmic/data.js';
import { returnPreparations } from '../src/cosmic/campaign.js';
import { quests } from '../src/cosmic/quests.js';
import { captureCosmicSave, restoreCosmicSave, validateCosmicSave } from '../src/cosmic/save.js';
import { ownWorld } from './helpers/cosmic-fixtures.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';

test('a developed newest planet and unlimited cash cannot skip an older product return',()=>{
    const s=new CosmicSimulation();s.money=1e30;s.planets.venus.departments.fruit.value=ECONOMY.expansion.previousLevel;
    assert.equal(s.buyPlanet('aurora'),true);s.planets.aurora.departments.bakery.value=ECONOMY.expansion.previousLevel;
    assert.equal(s.buyPlanet('cinder'),false);
    // The first research goal remains intact; frontier navigation resolves the return.
    const frontier=s.frontierGoal('cinder');
    const target=returnPreparations.cinder[0];
    assert.equal(frontier.planetId,'venus');assert.equal(frontier.targetLevel,target.level);
    assert.ok(frontier.text.includes(departmentById.fruit.catalog.find(p=>p.id===target.product).name));
    assert.ok(s.planetOffer('cinder').needs.some(r=>r.return));
    while(s.planets.venus.departments.fruit.value<target.level)assert.equal(s.buyUpgrade('venus','fruit','level'),true);
    assert.equal(s.buyPlanet('cinder'),true);
    assert.equal(s.discoveries.filter(key=>key.startsWith('fruit:')).length<50,true);
});

test('later expansion cycles through recent and founding industries without demanding full collections',()=>{
    const recent=new Set(),anchors=new Set();
    for(const world of planets.slice(2)) {
        const requirements=returnPreparations[world.id];assert.ok(requirements.length>=1);
        for(const r of requirements) {
            const home=planets.find(p=>p.id===r.planet),catalog=departmentById[r.department].catalog;
            assert.ok(home.order<world.order-1);
            assert.ok(r.level<catalog.at(-1).unlockLevel);
            assert.equal(catalog.find(p=>p.id===r.product).unlockLevel,r.level);
            assert.ok(quests.some(q=>q.id===r.questId&&q.kind==='return'&&q.target===r.level));
            (r.anchor?anchors:recent).add(r.planet);
        }
    }
    assert.ok(recent.size>=25);assert.ok(anchors.has('venus')&&anchors.has('aurora')&&anchors.has('cinder'));
    assert.ok(returnPreparations.elysium.find(r=>r.anchor).level>=1000);
});

test('old-world discoveries produce a strong lead, then newer discoveries can overtake them',()=>{
    const s=new CosmicSimulation();ownWorld(s,'aurora');
    const old=level=>s.product('venus','fruit',level).price;
    const newer=level=>s.product('aurora','bakery',level).price;
    assert.ok(old(499)<newer(175));assert.ok(old(500)>newer(175));
    assert.ok(old(525)>newer(150)*3);
    assert.ok(newer(250)>old(525)*2);
    assert.ok(old(1000)>newer(500)*4);
    assert.ok(newer(750)>old(1000)*2);
    const exportRatio=(olderLevel,newerLevel)=>{
        s.planets.venus.departments.fruit.value=olderLevel;
        s.planets.aurora.departments.bakery.value=newerLevel;
        return s.projected('venus')/s.projected('aurora');
    };
    assert.ok(exportRatio(525,150)>5);
    assert.ok(exportRatio(525,250)<.5);
    assert.ok(exportRatio(1000,500)>5);
    assert.ok(exportRatio(1000,750)<.5);
    const catalog=departmentById.fruit.catalog;
    for(let i=2;i<catalog.length;i++)assert.ok(catalog[i].discoveryFactor>catalog[i-1].discoveryFactor);
});

test('a return quest requires expansion, grants its reward once and survives reload',()=>{
    const s=new CosmicSimulation();s.money=1e30;
    while(s.planets.venus.departments.fruit.value<returnPreparations.cinder[0].level)s.buyUpgrade('venus','fruit','level');
    assert.equal(s.questClaims.includes('return:cinder:venus'),false);
    assert.equal(s.buyPlanet('aurora'),true);
    assert.equal(s.questClaims.includes('return:cinder:venus'),true);
    const saved=captureCosmicSave(s,10000),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,saved.savedAt);
    const points=copy.researchPoints,claims=[...copy.questClaims];copy.evaluateQuests();
    assert.equal(copy.researchPoints,points);assert.deepEqual(copy.questClaims,claims);
    validateCosmicSave(captureCosmicSave(copy));
});

test('anchor reward previews match real purchases and never revalue existing goods',()=>{
    const s=new CosmicSimulation();s.money=1e30;ownWorld(s,'solara');
    s.planets.venus.departments.fruit.value=returnPreparations.elysium.find(r=>r.anchor).level-1;s.advance(4);
    const cargo=structuredClone(s.cargo),stock=structuredClone(s.planets.venus.departments.fruit.stock);
    const offer=s.upgradeOffer('venus','fruit','level');assert.equal(s.buyUpgrade('venus','fruit','level'),true);
    assert.equal(s.permanentIncome,1);
    assert.ok(Math.abs(s.projected('venus')-offer.projectedAfter)<offer.projectedAfter*1e-12);
    assert.ok(s.questClaims.includes('return:elysium:venus'));
    assert.deepEqual(s.cargo,cargo);assert.deepEqual(s.planets.venus.departments.fruit.stock,stock);
});

test('planet prices rise much faster than the preceding expansion curve',()=>{
    for(const index of [2,3,5,10,20,29]) {
        const former=600*3.2**(index-1);
        assert.ok(planets[index].cost>former*3);
        assert.ok(planets[index].cost>planets[index-1].cost*6.9);
    }
});
