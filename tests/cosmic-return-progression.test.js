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
    const s=new CosmicSimulation({materialUpgrades:false});s.money=1e200;s.planets.venus.departments.fruit.value=ECONOMY.expansion.previousLevel;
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
    const s=new CosmicSimulation({materialUpgrades:false});ownWorld(s,'aurora');
    const old=level=>s.product('venus','fruit',level).price;
    const newer=level=>s.product('aurora','bakery',level).price;
    assert.ok(old(999)<newer(824));assert.ok(old(1000)>newer(824)*1.2);
    assert.ok(newer(825)>old(1000)*2);
    assert.ok(old(2699)<newer(2449));assert.ok(old(2700)>newer(2449)*1.2);
    assert.ok(newer(2450)>old(2700)*2);
    const exportRatio=(olderLevel,newerLevel)=>{
        s.planets.venus.departments.fruit.value=olderLevel;
        s.planets.aurora.departments.bakery.value=newerLevel;
        return s.projected('venus')/s.projected('aurora');
    };
    assert.ok(exportRatio(999,824)<1);
    assert.ok(exportRatio(1000,824)>1.2);
    assert.ok(exportRatio(1000,825)<1);
    const catalog=departmentById.fruit.catalog;
    for(let i=2;i<catalog.length;i++)assert.ok(catalog[i].discoveryFactor>catalog[i-1].discoveryFactor);
});

test('a late Verdara discovery overtakes Hearthwyn in actual deliveries until Hearthwyn discovers its next product',()=>{
    const s=new CosmicSimulation({materialUpgrades:false});ownWorld(s,'aurora');
    s.planets.venus.departments.fruit.value=2699;
    s.planets.aurora.departments.bakery.value=2449;
    for(const id of ['venus','aurora']){const cash=s.money;s.money=1e20;while(s.network.assigned(id).length<2){s.network.purchase('courier');const ship=s.logistics.ships.at(-1);ship.equipment=['resistance'];s.network.assign(ship.id,{source:id,destination:'earth'});}s.money=cash;}
    const receipts=()=>{
        s.advance(180,{emitEvents:false});s.drainEvents();
        s.advance(600);const values={venus:0,aurora:0};
        for(const event of s.drainEvents())if(event.kind==='delivery')values[event.planetId]+=event.value;
        return values;
    };
    const before=receipts();assert.ok(before.venus<before.aurora);
    const quote=s.quote('venus','fruit','level');s.money=quote.cost;
    const cargo=structuredClone(s.cargo);
    assert.equal(s.buyUpgrade('venus','fruit','level'),true);assert.equal(s.money,0);
    assert.deepEqual(s.cargo,cargo,'Already manufactured cargo retains its value');
    const reward=s.drainEvents().find(e=>e.kind==='product').discoveryReward;
    assert.equal(reward.after.name,departmentById.fruit.catalog[35].name);
    assert.equal(reward.profitGain,6);assert.ok(Number.isInteger(reward.profitGain));
    const after=receipts();assert.ok(after.venus>after.aurora*1.2);
    s.money=s.quote('aurora','bakery','level').cost;
    assert.equal(s.buyUpgrade('aurora','bakery','level'),true);
    const later=receipts();assert.ok(later.aurora>later.venus*2);
});

test('a return quest requires expansion, grants its reward once and survives reload',()=>{
    const s=new CosmicSimulation({materialUpgrades:false});s.money=1e200;
    while(s.planets.venus.departments.fruit.value<returnPreparations.cinder[0].level)assert.equal(s.buyUpgrade('venus','fruit','level'),true);
    assert.equal(s.questClaims.includes('return:cinder:venus'),false);
    assert.equal(s.buyPlanet('aurora'),true);
    assert.equal(s.questClaims.includes('return:cinder:venus'),true);
    const saved=captureCosmicSave(s,10000),copy=new CosmicSimulation({materialUpgrades:false});restoreCosmicSave(copy,saved,saved.savedAt);
    const points=copy.researchPoints,claims=[...copy.questClaims];copy.evaluateQuests();
    assert.equal(copy.researchPoints,points);assert.deepEqual(copy.questClaims,claims);
    validateCosmicSave(captureCosmicSave(copy));
});

test('anchor reward previews match real purchases and never revalue existing goods',()=>{
    const s=new CosmicSimulation({materialUpgrades:false});s.money=1e200;ownWorld(s,'solara');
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
