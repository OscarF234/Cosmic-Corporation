import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { research } from '../src/cosmic/data.js';
import { captureCosmicSave, restoreCosmicSave } from '../src/cosmic/save.js';
import { purchaseAlerts } from '../src/cosmic/purchaseAlerts.js';
import { ownWorld } from './helpers/cosmic-fixtures.js';

test('non-crafting research cannot be purchased or advertised even with unlimited funds',()=>{
 const s=new CosmicSimulation();s.money=1e100;
 for(const tech of research){const before=s.capture();assert.equal(s.researchOffer(tech.id).canBuy,false);assert.equal(s.buyResearch(tech.id),false);assert.deepEqual(s.capture(),before);}
 assert.equal(purchaseAlerts(s).research,false);
});
test('previously purchased research and bonuses survive saves while expansion has no retired gate',()=>{
 const s=new CosmicSimulation();s.researched=['production','materials'];const bonus=s.bonuses();
 const file=captureCosmicSave(s,10000),copy=new CosmicSimulation();restoreCosmicSave(copy,file,10000);
 assert.deepEqual(copy.researched,s.researched);assert.deepEqual(copy.bonuses(),bonus);assert.equal(copy.buyResearch('capacity'),false);
 assert.equal(copy.canAccess('mars'),true);assert.notEqual(copy.frontierGoal('mars').kind,'research');
});
