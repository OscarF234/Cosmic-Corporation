import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { createCosmicStore, resetCosmicProgress, restoreCosmicSave, SAVE_KEY, LEGACY_KEY } from '../src/cosmic/save.js';

test('reset replaces the running and saved corporation while keeping preferences and legacy data', () => {
    const values = new Map([[LEGACY_KEY, '{"original":true}'], ['cosmic-presentation', '{"muted":true}']]);
    const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    const store = createCosmicStore(storage), s = new CosmicSimulation();
    s.money = 1e30;
    s.buyPlanet('mars');
    s.buyPlanet('europa');
    s.buyDepartment('europa', 'toy');
    s.buyUpgrade('venus', 'fruit', 'value', 10);
    s.buyResearch('production');
    s.galaxy = 2;
    s.charters = 10;
    s.advance(5.5);
    assert.ok(s.cargo.length > 0);
    store.write(s);
    const reference = s;
    resetCosmicProgress(s, store);
    assert.equal(s, reference, 'The scene keeps its existing simulation reference');
    assert.deepEqual(s.capture(), new CosmicSimulation().capture());
    assert.deepEqual(s.drainEvents(), []);
    assert.equal(values.get(LEGACY_KEY), '{"original":true}');
    assert.equal(values.get('cosmic-presentation'), '{"muted":true}');
    assert.ok(values.has(SAVE_KEY));
    const saved = store.load(), reload = new CosmicSimulation();
    restoreCosmicSave(reload, saved, saved.savedAt);
    assert.deepEqual(reload.capture(), s.capture());
});

test('a failed reset write preserves current progress and the existing save', () => {
    const s = new CosmicSimulation();
    s.advance(14);
    const before = s.capture(), saved = JSON.stringify(before);
    let stored = saved;
    const store = createCosmicStore({ getItem: () => stored, setItem() { throw new Error('Storage full'); } });
    assert.throws(() => resetCosmicProgress(s, store), /Storage full/);
    assert.deepEqual(s.capture(), before);
    assert.equal(stored, saved);
});
