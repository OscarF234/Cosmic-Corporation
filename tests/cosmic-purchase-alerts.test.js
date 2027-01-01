import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { purchaseAlerts } from '../src/cosmic/purchaseAlerts.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';

test('purchase alerts follow cash, expansion prerequisites, and discovered destinations',()=>{
    const s=new CosmicSimulation({materialUpgrades:false});s.money=0;assert.equal(purchaseAlerts(s).planets.venus.any,false);
    s.money=s.quote('venus','fruit','value').cost;assert.equal(purchaseAlerts(s).planets.venus.departments.fruit,true);
    s.money=1e60;assert.equal(purchaseAlerts(s).planets.aurora.unlock,false);assert.equal(purchaseAlerts(s).planets.mars.any,false);
    while(s.planets.venus.departments.fruit.value<ECONOMY.expansion.firstPlanetLevel)assert.equal(s.buyUpgrade('venus','fruit','level'),true);
    assert.equal(purchaseAlerts(s).planets.aurora.unlock,true);
    assert.equal(purchaseAlerts(s).planets.venus.departments.bakery,undefined);
});
test('completed Product Level and Packaging & Shipping upgrades clear their affordability badge',()=>{
    const s=new CosmicSimulation();s.money=1e200;s.buyUpgrade('venus','fruit','level','max');
    while(s.buyPackaging('venus')) {}
    assert.equal(purchaseAlerts(s).planets.venus.any,false);s.planets.venus.packaging--;assert.equal(purchaseAlerts(s).planets.venus.any,true);
});
test('a nearby milestone can make an older industry lead, until the newer industry catches up',()=>{
    const s=new CosmicSimulation(),value=(planet,id,level)=>s.product(planet,id,level).price;
    assert.ok(value('aurora','bakery',824)>value('venus','fruit',999));
    assert.ok(value('venus','fruit',1000)>value('aurora','bakery',824));
    assert.ok(value('aurora','bakery',825)>value('venus','fruit',1000));
});
