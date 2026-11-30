import test from 'node:test';
import assert from 'node:assert/strict';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {UpgradeUnlockTracker} from '../src/cosmic/upgradeUnlocks.js';

test('core controls are available from the start and retired engines never become an upgrade option',()=>{
    const simulation=new CosmicSimulation(),tracker=new UpgradeUnlockTracker(simulation),before=simulation.capture();
    assert.deepEqual(tracker.collect(simulation),[]);
    simulation.planets.venus.departments.fruit.value=100;simulation.planets.venus.transport=3;
    assert.deepEqual(tracker.collect(simulation),[]);
    tracker.reset(simulation);assert.deepEqual(tracker.collect(simulation),[]);
    assert.equal(before.planets.venus.transport,1);
});

test('other owned planets and departments unlock their own controls independently',()=>{
    const simulation=new CosmicSimulation(),tracker=new UpgradeUnlockTracker(simulation);
    simulation.planets.mars.departments.meat.value=25;
    assert.deepEqual(tracker.collect(simulation),[],'An unowned planet cannot reveal upgrade controls');
    simulation.planets.mars.owned=true;
    simulation.planets.mars.departments.meat.owned=true;
    assert.deepEqual(tracker.collect(simulation),['mars:cargo','mars:meat:bulk']);
});
