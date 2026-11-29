import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {UpgradeUnlockTracker} from '../src/cosmic/upgradeUnlocks.js';

test('new cargo, engine and bulk upgrade options are reported once without changing the simulation',()=>{
    const simulation=new CosmicSimulation(),tracker=new UpgradeUnlockTracker(simulation);
    assert.deepEqual(tracker.collect(simulation),[]);
    simulation.planets.venus.departments.fruit.value=24;
    assert.deepEqual(tracker.collect(simulation),[]);
    simulation.planets.venus.departments.fruit.value=25;
    const before=simulation.capture();
    assert.deepEqual(tracker.collect(simulation),['venus:cargo','venus:fruit:bulk']);
    assert.deepEqual(tracker.collect(simulation),[]);
    assert.deepEqual(simulation.capture(),before);
    simulation.planets.venus.transport=3;
    assert.deepEqual(tracker.collect(simulation),['venus:engine']);
    simulation.planets.venus.transport=4;
    assert.deepEqual(tracker.collect(simulation),[]);
});

test('loaded options stay quiet and resetting after prestige allows future unlocks',()=>{
    const simulation=new CosmicSimulation();
    simulation.planets.venus.departments.fruit.value=25;
    simulation.planets.venus.transport=3;
    const tracker=new UpgradeUnlockTracker(simulation);
    assert.deepEqual(tracker.collect(simulation),[]);
    simulation.planets.venus.departments.fruit.value=1;
    simulation.planets.venus.transport=1;
    tracker.reset(simulation);
    assert.deepEqual(tracker.collect(simulation),[]);
    simulation.planets.venus.departments.fruit.value=25;
    assert.deepEqual(tracker.collect(simulation),['venus:cargo','venus:fruit:bulk']);
});

test('other owned planets and departments unlock their own controls independently',()=>{
    const simulation=new CosmicSimulation(),tracker=new UpgradeUnlockTracker(simulation);
    simulation.planets.mars.departments.meat.value=25;
    assert.deepEqual(tracker.collect(simulation),[],'An unowned planet cannot reveal upgrade controls');
    simulation.planets.mars.owned=true;
    simulation.planets.mars.departments.meat.owned=true;
    assert.deepEqual(tracker.collect(simulation),['mars:cargo','mars:meat:bulk']);
});
