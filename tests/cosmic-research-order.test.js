import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { research } from '../src/cosmic/data.js';
import { captureCosmicSave, restoreCosmicSave } from '../src/cosmic/save.js';
import { purchaseAlerts } from '../src/cosmic/purchaseAlerts.js';
import { ownWorld } from './helpers/cosmic-fixtures.js';

test('research requires every earlier entry even with unlimited funds', () => {
    const simulation = new CosmicSimulation();
    simulation.money = 1e60;
    ownWorld(simulation, 'mars');
    ownWorld(simulation, 'europa');
    for (const [index, tech] of research.entries()) {
        for (const later of research.slice(index + 1)) assert.equal(simulation.buyResearch(later.id), false);
        if (tech.galaxy) {
            assert.equal(simulation.buyResearch(tech.id), false, 'Keep the next-galaxy requirement');
            simulation.galaxy = tech.galaxy;
        }
        assert.equal(simulation.buyResearch(tech.id), true, tech.id);
        assert.equal(simulation.buyResearch(tech.id), false, 'Never charge or apply a bonus twice');
    }
});

test('existing branch-era research keeps its bonuses but new purchases must fill earlier gaps', () => {
    const simulation = new CosmicSimulation();
    simulation.money = 1e9;
    simulation.researched = ['production', 'materials'];
    const saved = captureCosmicSave(simulation, 10000), reloaded = new CosmicSimulation();
    restoreCosmicSave(reloaded, saved, saved.savedAt);
    assert.deepEqual(reloaded.researched, ['production', 'materials']);
    assert.equal(reloaded.bonuses().value, simulation.bonuses().value);
    assert.equal(reloaded.researchOffer('materials').done, true);
    assert.equal(reloaded.buyResearch('infrastructure'), false);
    assert.match(reloaded.researchOffer('infrastructure').requirement, /Expanded Cargo Bays/);
    assert.equal(reloaded.buyResearch('capacity'), true);
    assert.equal(reloaded.buyResearch('drives'), false, 'Corporate Charter comes first');
    assert.equal(reloaded.buyResearch('charter'), true);
    assert.equal(reloaded.buyResearch('drives'), true);
});

test('the interstellar goal and research alert follow the first incomplete step', () => {
    const simulation = new CosmicSimulation();
    simulation.money = 1e30;
    assert.equal(simulation.frontierGoal('aurora').research, research[0].id);
    assert.equal(purchaseAlerts(simulation).research, true);
    simulation.buyResearch(research[0].id);
    assert.equal(simulation.frontierGoal('aurora').research, research[1].id);
    assert.equal(simulation.researchOffer('materials').canBuy, false);
    assert.equal(simulation.researchOffer(research[1].id).canBuy, true);
});
