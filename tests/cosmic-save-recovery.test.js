import {ProgressionTester} from '../src/cosmic/progressionTesting.js';
import {createSaveScheduler,performanceMode,renderDimensions} from '../src/cosmic/performance.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { CosmicSimulation, freshPlanet } from '../src/cosmic/simulation.js';
import { planets } from '../src/cosmic/data.js';
import { createCosmicStore, captureCosmicSave, validateCosmicSave, restoreCosmicSave, resetCosmicProgress, SAVE_KEY, BACKUP_KEY } from '../src/cosmic/save.js';

function storage() {
    const values = new Map();
    return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('long production runs reload despite accumulated rounding differences in shipment totals', () => {
    const simulation = new CosmicSimulation();
    simulation.researched = ['production', 'capacity', 'drives', 'charter', 'materials', 'catalog', 'infrastructure', 'curvature'];
    for (const planet of planets) {
        const state = simulation.planets[planet.id] = freshPlanet(planet, true);
        state.transport = 24;
        state.engine = 1;
        for (const department of Object.values(state.departments)) {
            department.owned = true;
            department.speed = 10;
        }
    }
    simulation.advance(8 * 3600);
    assert.ok(Number.isFinite(simulation.stats.produced) && simulation.stats.produced > 1e5);
    // Inject a roundoff-sized difference independent of the current transport curve.
    simulation.stats.shipped = simulation.stats.produced + 1e-6;
    const store = createCosmicStore(storage());
    store.write(simulation);
    const saved = store.load(), reloaded = new CosmicSimulation();
    restoreCosmicSave(reloaded, saved, saved.savedAt);
    assert.deepEqual(reloaded.capture(), simulation.capture());
    for (const mutate of [
        state => state.stats.shipped = state.stats.produced + Math.max(1,state.stats.produced*1e-6),
        state => state.stats.delivered = state.stats.shipped + Math.max(1,state.stats.shipped*1e-6),
        state => state.stats.runEarned = state.stats.earned + Math.max(1,state.stats.earned*1e-6)
    ]) {
        const invalid = structuredClone(saved);
        // Exercise accounting validation independently of file-integrity checks.
        delete invalid.header.checksum;
        mutate(invalid.state);
        assert.throws(() => validateCosmicSave(invalid), /invalid corporation data/);
    }
});

test('damaged or missing primary saves recover the previous valid progress without altering it on load', () => {
    for (const primary of ['{broken', null]) {
        const target = storage(), store = createCosmicStore(target), simulation = new CosmicSimulation();
        simulation.buyUpgrade('venus', 'fruit', 'value');
        store.write(simulation);
        const previous = JSON.parse(target.getItem(SAVE_KEY));
        simulation.advance(20);
        store.write(simulation);
        assert.equal(store.recovered, false);
        assert.deepEqual(JSON.parse(target.getItem(BACKUP_KEY)), previous);
        if (primary === null) target.values.delete(SAVE_KEY); else target.setItem(SAVE_KEY, primary);
        assert.deepEqual(store.load(), previous);
        assert.equal(store.recovered, true);
        assert.equal(target.getItem(SAVE_KEY), primary, 'Loading alone must not overwrite damaged data');
        const reloaded = new CosmicSimulation();
        restoreCosmicSave(reloaded, store.load(), previous.savedAt);
        reloaded.advance(10);
        store.write(reloaded);
        assert.equal(store.load().state.elapsed, 10, 'Autosave can continue after recovery');
        assert.equal(store.recovered, false);
    }
});

test('invalid new states and unreadable saves leave existing progress untouched', () => {
    const target = storage(), store = createCosmicStore(target), simulation = new CosmicSimulation();
    store.write(simulation);
    const before = new Map(target.values);
    simulation.money = NaN;
    assert.throws(() => store.write(simulation), /invalid corporation data/);
    assert.deepEqual(target.values, before);
    target.setItem(SAVE_KEY, '{broken');
    target.setItem(BACKUP_KEY, '{also broken');
    const damaged = new Map(target.values);
    assert.throws(() => store.load());
    assert.deepEqual(target.values, damaged);
});

test('a full backup slot does not block saving, while primary storage errors remain visible', () => {
    const target = storage(), simulation = new CosmicSimulation();
    const store = createCosmicStore({ getItem: target.getItem, setItem(key, value) {
        if (key === BACKUP_KEY) throw new Error('Quota exceeded');
        target.setItem(key, value);
    } });
    assert.equal(store.write(simulation), true);
    simulation.advance(12);
    assert.equal(store.write(simulation), true);
    assert.equal(store.load().state.elapsed, 12);
    const unavailable = createCosmicStore({ getItem() { throw new Error('Storage blocked'); }, setItem() { throw new Error('Storage blocked'); } });
    assert.throws(() => unavailable.load(), /Storage blocked/);
    assert.throws(() => unavailable.write(simulation), /Storage blocked/);
});

test('blocked browser storage is handled when loading rather than crashing store construction', t => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    t.after(() => {
        if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
        else delete globalThis.localStorage;
    });
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Storage blocked'); } });
    const store = createCosmicStore();
    assert.throws(() => store.load(), /Storage blocked/);
    assert.throws(() => store.write(new CosmicSimulation()), /Storage blocked/);
});

test('reset replaces the recovery copy too so it cannot revive a discarded run', () => {
    const target = storage(), store = createCosmicStore(target), simulation = new CosmicSimulation();
    simulation.advance(60);
    store.write(simulation);
    resetCosmicProgress(simulation, store);
    target.setItem(SAVE_KEY, '{broken');
    assert.deepEqual(store.load().state, new CosmicSimulation().capture());
});

test('game startup recovers progress and its autosave callback persists purchases across reloads', () => {
    // Execute the real bootstrap with rendering adapters: Phaser/CSS need a
    // browser, but loading, save callbacks and error handling must run here too.
    const source = readFileSync(new URL('../src/cosmic/main.js', import.meta.url), 'utf8')
        .replace(/^import .*;[\r\n]*/gm, '').replace('export default function', 'function');
    const target = storage(), initial = new CosmicSimulation();
    initial.buyUpgrade('venus', 'fruit', 'value');
    initial.advance(15);
    createCosmicStore(target).write(initial);
    target.setItem(SAVE_KEY, '{broken');
    const start = () => {
        const notices = [];
        let simulation, callbacks, pending;
        const boot = runInNewContext(`${source}\nstartCosmicCorporation;`, {
            CosmicSimulation, ProgressionTester, createCosmicStore: () => createCosmicStore(target), restoreCosmicSave, resetCosmicProgress,performanceMode,renderDimensions,
            createSaveScheduler:write=>createSaveScheduler(write,{setTimer(fn){pending=fn;return 1;},clearTimer(){pending=null;}}),
            createCosmicUI(state, _store, handlers) { simulation = state; callbacks = handlers; return { notify: message => notices.push(message) }; },
            CosmicScene: class { constructor() { this.lastClock = Date.now(); } },
            Game: class { constructor() { this.events = { once() {} }; } },
            AUTO: 0, Scale: { NONE: 0 }, ResizeObserver: class {},
            document: { getElementById: () => ({ clientWidth: 800, clientHeight: 600 }) }
        });
        boot();
        return { simulation, callbacks, notices,flush(){pending?.();} };
    };
    const game = start();
    assert.equal(game.simulation.planets.venus.departments.fruit.value, 2);
    assert.match(game.notices[0], /Recovered.*Autosave is active/);
    assert.equal(game.simulation.buyUpgrade('venus', 'fruit', 'value'), true);
    game.callbacks.save();game.flush();
    const reloaded = start();
    assert.equal(reloaded.simulation.planets.venus.departments.fruit.value, 3);
    assert.ok(reloaded.simulation.money >= game.simulation.money);
    reloaded.callbacks.save();reloaded.flush();
    assert.equal(createCosmicStore(target).load().state.planets.venus.departments.fruit.value,3,'Recovery must not leave autosave paused');
});
