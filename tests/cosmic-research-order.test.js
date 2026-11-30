import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {research,researchById,planets} from '../src/cosmic/data.js';
import {captureCosmicSave,restoreCosmicSave,validateCosmicSave} from '../src/cosmic/save.js';
import {purchaseAlerts} from '../src/cosmic/purchaseAlerts.js';
import {ownWorld} from './helpers/cosmic-fixtures.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {researchInvestment} from '../src/cosmic/researchBalance.js';
import {researchExtensions} from '../src/cosmic/researchExtensions.js';

test('independent starting branches and their children do not require unrelated research',()=>{
    const s=new CosmicSimulation();s.money=1e60;
    assert.deepEqual(research.filter(t=>s.researchOffer(t.id).canBuy).map(t=>t.id),['production','capacity','charter']);
    assert.equal(s.buyResearch('drives'),false);
    assert.equal(s.buyResearch('capacity'),true);assert.equal(s.buyResearch('drives'),true);
    assert.equal(s.researched.includes('production'),false);assert.equal(s.researched.includes('charter'),false);
    assert.equal(s.buyResearch('drives'),false,'Cannot pay or apply a benefit twice');
    assert.equal(s.buyResearch('charter'),true);assert.equal(s.buyResearch('catalog'),true);
});
test('merging branches require every connected parent and preserve expansion and prestige gates',()=>{
    const s=new CosmicSimulation();s.money=1e60;
    s.buyResearch('production');s.buyResearch('materials');
    assert.deepEqual(s.researchOffer('infrastructure').missing,['drives']);
    s.buyResearch('capacity');s.buyResearch('drives');
    assert.equal(s.buyResearch('infrastructure'),false);assert.match(s.researchOffer('infrastructure').requirement,/2 worlds/);
    ownWorld(s,'aurora');assert.equal(s.buyResearch('infrastructure'),true);
    assert.equal(s.buyResearch('curvature'),false);assert.match(s.researchOffer('curvature').requirement,/Catalog Intelligence/);
    s.buyResearch('charter');s.buyResearch('catalog');assert.equal(s.buyResearch('curvature'),false);
    ownWorld(s,'cinder');assert.equal(s.buyResearch('curvature'),true);
    assert.equal(s.buyResearch('commerce'),false);assert.match(s.researchOffer('commerce').requirement,/6 worlds/);
    for(const p of planets.slice(0,6))ownWorld(s,p.id);assert.equal(s.buyResearch('commerce'),true);
    assert.equal(s.buyResearch('exotic'),false);s.galaxy=1;assert.equal(s.buyResearch('exotic'),true);
});
test('existing branch saves retain purchases and bonuses without forcing unrelated gaps to be filled',()=>{
    const s=new CosmicSimulation();s.money=1e60;s.researched=['production','materials'];
    const saved=captureCosmicSave(s,10000),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,saved.savedAt);
    assert.deepEqual(copy.researched,s.researched);assert.deepEqual(copy.bonuses(),s.bonuses());
    assert.equal(copy.researchOffer('materials').done,true);assert.equal(copy.buyResearch('materials'),false);
    assert.equal(copy.buyResearch('capacity'),true);assert.equal(copy.buyResearch('drives'),true);
    ownWorld(copy,'aurora');assert.equal(copy.buyResearch('infrastructure'),true);
    assert.equal(copy.researched.includes('charter'),false);validateCosmicSave(captureCosmicSave(copy));
});
test('interstellar guidance chooses the cheapest incomplete prerequisite on the actual path',()=>{
    const s=new CosmicSimulation();s.money=1e60;
    assert.equal(s.frontierGoal('mars').research,'production');assert.equal(purchaseAlerts(s).research,true);
    s.buyResearch('production');assert.equal(s.frontierGoal('mars').research,'capacity');
    s.buyResearch('capacity');assert.equal(s.frontierGoal('mars').research,'charter');
    s.buyResearch('charter');assert.equal(s.frontierGoal('mars').research,'catalog');
    assert.equal(s.researchOffer('materials').canBuy,true);assert.equal(s.researchOffer('drives').canBuy,true);
});
test('quest discounts remain proportional late in the game and never spend funds or points on a failed buy',()=>{
    const s=new CosmicSimulation();s.researchPoints=40;
    let offer=s.researchOffer('production');assert.equal(offer.points,25);assert.equal(offer.cost,researchById.production.cost*.75);
    s.money=offer.cost-1;assert.equal(s.buyResearch('production'),false);assert.equal(s.researchPoints,40);
    s.money=offer.cost;assert.equal(s.buyResearch('production'),true);assert.equal(s.money,0);
    assert.equal(s.researchPoints,18,'25 spent, then the one-time production quest earns three');
    s.researched=research.filter(t=>!['commerce','exotic'].includes(t.id)).map(t=>t.id);
    for(const p of planets.slice(0,6))ownWorld(s,p.id);
    offer=s.researchOffer('commerce');assert.equal(offer.points,18);assert.equal(offer.discount,.18);
    assert.ok(Math.abs(offer.cost-offer.baseCost*.82)<offer.baseCost*1e-14);
});
test('research graph is acyclic, uses fixed readable reference prices and preserves original prerequisite compatibility',()=>{
    const visited=new Set(),visiting=new Set();
    const visit=id=>{assert.ok(!visiting.has(id));if(visited.has(id))return;visiting.add(id);
        for(const parent of researchById[id].requires){assert.ok(researchById[parent]);visit(parent);}
        visiting.delete(id);visited.add(id);
    };
    for(const tech of research){visit(tech.id);assert.ok(Number.isFinite(tech.cost)&&tech.cost>0);
        assert.equal(tech.cost,researchInvestment(ECONOMY.researchCosts[tech.id]));
        for(const parent of tech.requires)if(!tech.galaxy)assert.ok(tech.cost>researchById[parent].cost);
    }
    const s=new CosmicSimulation(),price=s.researchOffer('materials').baseCost;s.advance(3600,{emitEvents:false});
    s.money=1e50;s.planets.venus.departments.fruit.value=1000;
    assert.equal(s.researchOffer('materials').baseCost,price,'No moving prices based on wealth, playtime or upgrades');
});

test('eighteen refinements expand the tree without adding tolls to the existing expansion path',()=>{
    assert.equal(researchExtensions.length,18);assert.equal(research.length,28);
    const s=new CosmicSimulation();s.money=1e60;for(const p of planets.slice(0,6))ownWorld(s,p.id);
    for(const id of ['production','capacity','charter','materials','drives','catalog','infrastructure','curvature','commerce'])
        assert.equal(s.buyResearch(id),true,id);
    assert.equal(s.researched.length,9);assert.equal(s.canAccess('mars'),true);
    for(const id of ['quality','manifests','marketing'])assert.equal(s.researchOffer(id).canBuy,true);
    validateCosmicSave(captureCosmicSave(s));
});

test('new refinements apply their modest bonuses once and preserve existing cargo, saves and offline replay',()=>{
    const s=new CosmicSimulation();s.money=1e60;for(const p of planets.slice(0,9))ownWorld(s,p.id);
    for(const id of ['production','capacity','charter','materials','drives','catalog','infrastructure','curvature','commerce'])s.buyResearch(id);
    s.advance(4);const cargo=structuredClone(s.cargo),worlds=structuredClone(s.planets),before=s.bonuses();
    for(const tech of researchExtensions){assert.equal(s.buyResearch(tech.id),true,tech.id);assert.equal(s.buyResearch(tech.id),false);}
    const after=s.bonuses(),near=(a,b)=>assert.ok(Math.abs(a-b)<Math.abs(b)*1e-12);
    near(after.value/before.value,1.05**6);
    near(after.production/before.production,1.10**2*1.08**2);
    near(after.capacity/before.capacity,1.08**2*1.10);
    near(after.speed/before.speed,1.06*1.08**2);near(after.cost/before.cost,.98**2);
    assert.deepEqual(s.cargo,cargo);assert.deepEqual(s.planets,worlds);
    const saved=captureCosmicSave(s,10000),copy=new CosmicSimulation();restoreCosmicSave(copy,saved,saved.savedAt);
    assert.deepEqual(copy.bonuses(),s.bonuses());assert.deepEqual(copy.researched,s.researched);
    s.advance(3600,{emitEvents:false});restoreCosmicSave(copy,saved,saved.savedAt+3600000);
    assert.deepEqual(copy.capture(),s.capture());validateCosmicSave(captureCosmicSave(copy));
});

test('refinement tiers require expansion even with unlimited money',()=>{
    const s=new CosmicSimulation();s.money=1e60;ownWorld(s,'aurora');
    for(const id of ['production','materials','quality','workflows','automation'])assert.equal(s.buyResearch(id),true);
    assert.equal(s.buyResearch('cultivation'),false);ownWorld(s,'cinder');assert.equal(s.buyResearch('cultivation'),true);
    assert.equal(s.buyResearch('fabrication'),false);ownWorld(s,'mars');assert.equal(s.buyResearch('fabrication'),true);
    assert.equal(s.buyResearch('synthesis'),false);for(const p of planets.slice(0,6))ownWorld(s,p.id);
    assert.equal(s.buyResearch('synthesis'),false);for(const p of planets.slice(0,9))ownWorld(s,p.id);
    assert.equal(s.buyResearch('synthesis'),true);
});
