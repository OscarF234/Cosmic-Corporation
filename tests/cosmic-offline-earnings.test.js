import {ProgressionTester} from '../src/cosmic/progressionTesting.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {createSaveScheduler,performanceMode,renderDimensions} from '../src/cosmic/performance.js';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { captureCosmicSave, restoreCosmicSave, createCosmicStore, SAVE_KEY } from '../src/cosmic/save.js';
import { formatIdleTime, showOfflineEarnings } from '../src/cosmic/offlineEarnings.js';

function environment() {
    const document = new EventTarget();
    class Element extends EventTarget {
        constructor() { super(); this.children = []; this.inert = false; this.textContent = ''; }
        append(...nodes) { for (const node of nodes) { this.children.push(node); node.parent = this; } }
        remove() { this.parent.children = this.parent.children.filter(node => node !== this); }
        setAttribute(key, value) { this[key] = value; }
        focus() { document.activeElement = this; }
        click() { this.dispatchEvent(new Event('click')); }
    }
    const app = new Element(), stage = new Element(), prior = new Element();
    const flatten = node => [node, ...node.children.flatMap(flatten)];
    stage.id = 'space-container';
    app.append(stage, prior);
    prior.inert = true;
    stage.focus();
    document.getElementById = id => id === 'app' ? app : flatten(app).find(node => node.id === id);
    document.createElement = () => new Element();
    return { document, app, stage, prior, text: () => flatten(app).map(node => node.textContent).join(' '),
        continue: () => flatten(app).find(node => node.textContent === 'Continue').click() };
}

test('idle time is readable for short visits and multi-day absences', () => {
    assert.equal(formatIdleTime(0), '0s');
    assert.equal(formatIdleTime(59.9), '59s');
    assert.equal(formatIdleTime(65), '1m 5s');
    assert.equal(formatIdleTime(7500), '2h 5m');
    assert.equal(formatIdleTime(183600), '2d 3h');
});

test('a return screen shows the actual credited cash and time away until Continue is pressed', () => {
    const env = environment(), original = new CosmicSimulation();
    const saved = captureCosmicSave(original, 100000), simulation = new CosmicSimulation();
    const report = restoreCosmicSave(simulation, saved, 160000);
    const before = simulation.capture(), screen = showOfflineEarnings(report, env.document);
    assert.equal(env.document.getElementById('offline-time-away').textContent, '1m');
    assert.equal(env.document.getElementById('offline-earned').textContent,
        (simulation.money - original.money).toLocaleString('en-US', { style: 'currency', currency: 'USD' }));
    assert.match(env.text(), /already been added/);
    assert.equal(env.stage.inert, true);
    assert.equal(env.document.activeElement.textContent, 'Continue');
    assert.deepEqual(simulation.capture(), before, 'Displaying the report must not grant another payment');
    env.continue();
    assert.equal(env.document.getElementById('offline-earnings'), undefined);
    assert.equal(env.stage.inert, false);
    assert.equal(env.prior.inert, true, 'Restore the prior accessibility state');
    assert.equal(env.document.activeElement, env.stage);
    screen.destroy();
    assert.deepEqual(simulation.capture(), before);
});

test('the screen distinguishes actual absence from the full-day earnings cap', () => {
    const env = environment(), simulation = new CosmicSimulation();
    const report = restoreCosmicSave(simulation, captureCosmicSave(new CosmicSimulation(), 100000), 100000 + 2*86400000);
    assert.equal(report.awaySeconds, 172800);
    assert.equal(report.seconds, 86400);
    const screen = showOfflineEarnings(report, env.document);
    assert.equal(env.document.getElementById('offline-time-away').textContent, '2d');
    assert.match(env.text(), /first 1d away \(the offline limit\)/);
    screen.destroy();
});

test('a short reload skips the screen and a save failure stays visible in the report', () => {
    const env = environment();
    assert.equal(showOfflineEarnings({ seconds: 4, earned: 0 }, env.document), null);
    assert.equal(env.stage.inert, false);
    const screen = showOfflineEarnings({ seconds: 10, earned: 0, saved: false }, env.document);
    assert.equal(env.document.getElementById('offline-earned').textContent, '$0.00');
    assert.match(env.text(), /Browser saving failed/);
    const key = new Event('keydown', { cancelable: true });
    key.key = 'Escape';
    env.document.dispatchEvent(key);
    assert.equal(key.defaultPrevented, true);
    assert.equal(env.stage.inert, false);
    screen.destroy();
});

test('checkpointing offline earnings before Continue prevents replaying the same absence on reload', () => {
    const values = new Map();
    const store = createCosmicStore({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
    const simulation = new CosmicSimulation(), initial = captureCosmicSave(simulation, Date.now() - 60000);
    const report = restoreCosmicSave(simulation, initial);
    assert.ok(report.earned > 0);
    store.write(simulation);
    const saved = store.load(), reload = new CosmicSimulation();
    const again = restoreCosmicSave(reload, saved, saved.savedAt);
    assert.equal(again.seconds, 0);
    assert.equal(again.earned, 0);
    assert.deepEqual(reload.capture(), simulation.capture());
});

test('actual startup checkpoints the return earnings before opening the screen and skips it on immediate reload', () => {
    const env = environment(), values = new Map();
    const store = createCosmicStore({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
    values.set(SAVE_KEY, JSON.stringify(captureCosmicSave(new CosmicSimulation(), Date.now() - 60000)));
    const reports = [];
    const source = readFileSync(new URL('../src/cosmic/main.js', import.meta.url), 'utf8')
        .replace(/^import .*;[\r\n]*/gm, '').replace('export default function', 'function');
    let simulation;
    const boot = runInNewContext(`${source}\nstartCosmicCorporation;`, {
        CosmicSimulation, ProgressionTester, createCosmicStore: () => store, restoreCosmicSave,createSaveScheduler,performanceMode,renderDimensions,
        createCosmicUI(state) { simulation = state; return { notify() {} }; },
        CosmicScene: class {}, Game: class { constructor() { this.events = { once() {} }; } },
        AUTO: 0, Scale: { NONE: 0 }, ResizeObserver: class {}, document: env.document,
        showOfflineEarnings(report) {
            assert.deepEqual(store.load().state, simulation.capture(), 'Persist before presenting the reward');
            reports.push(report);
            return showOfflineEarnings(report, env.document);
        }
    });
    boot();
    assert.equal(reports.length, 1);
    assert.ok(reports[0].earned > 0);
    assert.equal(reports[0].saved, true);
    assert.ok(env.document.getElementById('offline-earnings'));
    const money = simulation.money;
    env.continue();
    assert.equal(simulation.money, money, 'Continue is a dismissal, not another claim');
    boot();
    assert.equal(reports.length, 1);
    assert.equal(simulation.money, money);
});
