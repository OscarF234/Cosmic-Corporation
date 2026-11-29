import test from 'node:test';
import assert from 'node:assert/strict';
import { createCosmicUI } from '../src/cosmic/ui.js';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { createCosmicStore, resetCosmicProgress } from '../src/cosmic/save.js';
import { research } from '../src/cosmic/data.js';

// Exercise real UI event handlers with a small DOM/Canvas adapter. This verifies
// reset behavior, not browser layout or rendering.
function environment() {
    const keys = ['document', 'localStorage', 'Option', 'requestAnimationFrame', 'cancelAnimationFrame'];
    const previous = Object.fromEntries(keys.map(key => [key, globalThis[key]]));
    const flatten = node => node.children.flatMap(child => [child, ...flatten(child)]);
    const gradient = { addColorStop() {} };
    const context = new Proxy({}, { get: (_, key) => key.startsWith('create') ? () => gradient : () => {} });
    class Element extends EventTarget {
        constructor(tag = 'div') {
            super();
            this.tagName = tag;
            this.children = [];
            this.dataset = {};
            this.attributes = {};
            this.style = { setProperty() {} };
            this.classList = { toggle() {}, add() {}, remove() {} };
            this.textContent = '';
            this.hidden = false;
            this.disabled = false;
        }
        append(...nodes) { for (const node of nodes) { node.parentElement = this; this.children.push(node); } }
        replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
        add(node) { this.append(node); }
        focus() { document.activeElement = this; }
        click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
        setAttribute(key, value) { this.attributes[key] = value; }
        getContext() { return context; }
        toDataURL() { return 'data:image/png;base64,placeholder'; }
        querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
        querySelectorAll(selector) {
            return flatten(this).filter(node => selector.split(',').some(part => {
                if (part.startsWith('#')) return node.id === part.slice(1);
                if (part.startsWith('.')) return node.className?.split(' ').includes(part.slice(1));
                if (part.startsWith('[')) return Object.hasOwn(node.attributes, part.slice(1, -1));
                return node.tagName === part;
            }));
        }
        set innerHTML(html) {
            this.children = [];
            const stack = [this];
            for (const match of html.matchAll(/<([^>]+)>|([^<]+)/g)) {
                if (match[2]) { stack.at(-1).textContent += match[2]; continue; }
                const tag = match[1];
                if (tag.startsWith('/')) { stack.pop(); continue; }
                const node = new Element(tag.split(/\s/)[0]);
                for (const a of tag.matchAll(/([\w-]+)="([^"]*)"/g)) node[a[1] === 'class' ? 'className' : a[1]] = a[2];
                node.hidden = /\bhidden(?:\s|$)/.test(tag);
                stack.at(-1).append(node);
                if (!['input', 'img', 'br'].includes(node.tagName)) stack.push(node);
            }
        }
    }
    const app = new Element(), document = new Element();
    document.getElementById = id => id === 'app' ? app : flatten(app).find(node => node.id === id);
    document.createElement = tag => new Element(tag);
    const values = new Map([['cosmic-presentation', '{"muted":true,"intensity":"reduced"}']]);
    globalThis.document = document;
    globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    globalThis.Option = class extends Element { constructor(text, value) { super('option'); this.textContent = text; this.value = value; } };
    globalThis.requestAnimationFrame = () => 1;
    globalThis.cancelAnimationFrame = () => {};
    return { document, nodes: () => flatten(app), click(text) {
        const button = flatten(app).find(node => node.tagName === 'button' && node.textContent === text);
        assert.ok(button, `Missing button: ${text}`);
        button.click();
    }, restore() {
        for (const [key, value] of Object.entries(previous)) {
            if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
        }
    } };
}

test('reset button requires confirmation, cancellation preserves progress, and confirmation resets the screen and save', t => {
    const env = environment(), simulation = new CosmicSimulation(), store = createCosmicStore();
    let ui, resets = 0;
    t.after(() => { ui?.destroy(); env.restore(); });
    simulation.money = 1e8;
    simulation.buyPlanet('mars');
    simulation.buyUpgrade('venus', 'fruit', 'value', 10);
    simulation.charters = 3;
    store.write(simulation);
    ui = createCosmicUI(simulation, store, { onReset() { resets++; resetCosmicProgress(simulation, store); } });
    env.click('Settings');
    env.click('Reset progress');
    assert.equal(env.document.getElementById('modal-title').textContent, 'Reset all progress?');
    assert.equal(resets, 0);
    env.click('Cancel');
    assert.equal(resets, 0);
    assert.equal(simulation.charters, 3);
    env.click('Reset progress');
    env.click('Confirm reset');
    assert.equal(resets, 1);
    assert.deepEqual(simulation.capture(), new CosmicSimulation().capture());
    assert.equal(store.load().state.money, 25);
    assert.equal(env.document.getElementById('modal').hidden, true);
    assert.equal(env.document.getElementById('discovery').hidden, true);
    assert.equal(ui.selectedPlanet, 'venus');
    assert.equal(ui.settings.muted, true);
});

test('failed reset stays on the confirmation screen and reports an error without claiming success', t => {
    const env = environment(), simulation = new CosmicSimulation();
    let ui;
    t.after(() => { ui?.destroy(); env.restore(); });
    simulation.money = 1234;
    ui = createCosmicUI(simulation, createCosmicStore(), { onReset() { throw new Error('Storage full'); } });
    env.click('Settings');
    env.click('Reset progress');
    env.click('Confirm reset');
    assert.equal(simulation.money, 1234);
    assert.equal(env.document.getElementById('modal').hidden, false);
    assert.match(env.document.getElementById('notice').textContent, /could not be reset: Storage full/);
});

test('fresh progression shows one goal and reveals extra controls as they become relevant', t => {
    const env = environment(), simulation = new CosmicSimulation();
    let ui;
    t.after(() => { ui?.destroy(); env.restore(); });
    ui = createCosmicUI(simulation, createCosmicStore());
    const panel = () => env.document.getElementById('planet-panel');
    assert.match(env.document.getElementById('goal-label').textContent, /discover Orange at Lv 25/);
    assert.equal(env.document.getElementById('research-open').hidden, false);
    assert.equal(panel().querySelector('[data-upgrade=breakthrough]'),null);
    assert.equal(env.document.getElementById('system-switch'), undefined);
    assert.equal(panel().dataset.view, 'planet');
    assert.ok(panel().querySelector('.planet-overview'));
    assert.ok(panel().querySelector('.dock-product'));
    assert.ok(panel().querySelector('.dock-upgrades'));
    assert.equal(panel().querySelector('.logistics-controls').hidden, true);
    assert.equal(panel().querySelector('.production-details'),null);
    assert.equal(panel().querySelector('.planet-summary').children.length,4);
    assert.equal(panel().querySelector('.planet-title').querySelector('p'),null);
    assert.equal(panel().querySelector('.product-value').textContent, '$0.75 / unit');
    const tabs = panel().querySelector('.department-tabs').children;
    assert.equal(tabs.find(b => b.textContent === 'Aesthetic Attires').hidden, true);
    simulation.planets.venus.departments.fruit.value = 25;
    ui.update();
    assert.equal(panel().querySelector('.logistics-controls').hidden, false);
    assert.equal(panel().querySelector('.engine-controls').hidden, true);
    simulation.planets.venus.transport = 3;
    ui.update();
    assert.equal(panel().querySelector('.engine-controls').hidden, false);
    simulation.planets.venus.departments.bakery.owned = true;
    simulation.planets.venus.departments.bakery.value = 25;
    ui.update();
    assert.equal(env.document.getElementById('research-open').hidden, false);
    env.document.getElementById('next-goal').click();
    assert.equal(ui.selectedDepartment, 'bakery');
    assert.equal(panel().querySelector('.product-copy').querySelector('h3').textContent, 'Dinner Roll');
});

test('planet controls show preparation instead of allowing a cash-only shortcut', t => {
    const env = environment(), simulation = new CosmicSimulation();
    let ui;
    t.after(() => { ui?.destroy(); env.restore(); });
    simulation.money = 1e30;
    ui = createCosmicUI(simulation, createCosmicStore());
    ui.selectPlanet('mars');
    const unlock = env.document.getElementById('planet-panel').querySelector('.planet-unlock');
    assert.equal(unlock.disabled, true);
    assert.match(unlock.textContent, /Fresh Picks Lv 100/);
    unlock.click();
    assert.equal(simulation.planets.mars.owned, false);
});

test('Europa reveals outer planet previews while establishment still requires research', t => {
    const env = environment(), simulation = new CosmicSimulation();
    let ui;
    t.after(() => { ui?.destroy(); env.restore(); });
    ui = createCosmicUI(simulation, createCosmicStore());
    ui.selectPlanet('europa');
    assert.equal(ui.selectedPlanet, 'venus');
    assert.match(env.document.getElementById('notice').textContent, /Establish Mars/);
    simulation.planets.mars.owned = true;
    ui.selectPlanet('europa');
    assert.equal(ui.selectedPlanet, 'europa');
    ui.selectPlanet('aurora');
    assert.equal(ui.selectedPlanet, 'europa');
    assert.match(env.document.getElementById('notice').textContent, /Establish Europa/);
    simulation.planets.europa.owned = true;
    simulation.money = 1e30;
    for (const id of ['aurora', 'cinder', 'elysium']) {
        ui.selectPlanet(id);
        assert.equal(ui.selectedPlanet, id);
        const unlock = env.document.getElementById('planet-panel').querySelector('.planet-unlock');
        assert.equal(unlock.disabled, true);
        assert.match(unlock.textContent, /CURVATURE PROPULSION/);
        unlock.click();
        assert.equal(simulation.planets[id].owned, false);
    }
});

test('upgrade, department and research buttons mark only affordable valid purchases', t => {
    const env = environment(), simulation = new CosmicSimulation();
    let ui;
    t.after(() => { ui?.destroy(); env.restore(); });
    ui = createCosmicUI(simulation, createCosmicStore());
    const valueBuy = () => env.nodes().find(node => node.dataset.upgrade === 'value').querySelector('button');
    const bakeryTab = () => env.nodes().find(node => node.tagName === 'button' && node.textContent === 'Golden Crust');
    simulation.money = 0;
    ui.update();
    assert.equal(valueBuy().dataset.affordable, 'false');
    assert.equal(bakeryTab().dataset.affordable, 'false');
    simulation.money = 3;
    ui.update();
    assert.equal(valueBuy().dataset.affordable, 'true');
    assert.equal(valueBuy().attributes['aria-description'], 'Available to buy');
    simulation.planets.venus.departments.fruit.value = 25;
    simulation.money = 50;
    ui.update();
    assert.equal(bakeryTab().dataset.affordable, 'true');
    simulation.money = 150;
    ui.update();
    assert.equal(env.document.getElementById('research-open').dataset.affordable, 'true');
    simulation.money = 0;
    ui.update();
    assert.equal(env.document.getElementById('research-open').dataset.affordable, 'false');
});

test('research is one ordered list of cards and only the next purchase is enabled', t => {
    const env = environment(), simulation = new CosmicSimulation();
    let ui;
    t.after(() => { ui?.destroy(); env.restore(); });
    simulation.money = 1e30;
    ui = createCosmicUI(simulation, createCosmicStore());
    env.click('Research');
    const list = env.nodes().find(node => node.className === 'research-list');
    assert.ok(list);
    assert.equal(list.tagName, 'ol');
    assert.equal(list.children.length, research.length);
    assert.deepEqual(list.children.map(row => row.dataset.research), research.map(tech => tech.id));
    assert.equal(env.nodes().some(node => ['research-grid', 'research-board', 'research-links'].includes(node.className)), false);
    for (const [index, row] of list.children.entries()) assert.equal(row.querySelector('button').disabled, index !== 0);
    list.children[0].querySelector('button').click();
    assert.deepEqual(simulation.researched, [research[0].id]);
    assert.equal(list.children[0].querySelector('button').disabled, true);
    assert.equal(list.children[1].querySelector('button').disabled, false);
    assert.equal(list.children[2].querySelector('button').disabled, true);
});

test('Enable effects turns screen shake back on and exposes a working preview button', t => {
    const env = environment(), simulation = new CosmicSimulation();
    let ui, previews = 0;
    t.after(() => { ui?.destroy(); env.restore(); });
    localStorage.setItem('cosmic-presentation', JSON.stringify({ intensity: 'reduced', shake: false, muted: true }));
    ui = createCosmicUI(simulation, createCosmicStore());
    ui.bindScene({ previewShake() { previews++; } });
    env.click('Settings');
    const preview = () => env.nodes().find(node => node.textContent === 'Test camera shake');
    assert.equal(preview().disabled, true);
    env.click('Enable effects');
    assert.equal(ui.settings.intensity, 'normal');
    assert.equal(ui.settings.shake, true);
    assert.equal(env.document.getElementById('screen-shake').checked, true);
    assert.equal(JSON.parse(localStorage.getItem('cosmic-presentation')).shake, true);
    assert.equal(preview().disabled, false);
    env.click('Test camera shake');
    assert.equal(previews, 1);
});

test('an older explicit Normal preference defaults shake on even when the OS prefers reduced motion', t => {
    const env = environment(), previous = globalThis.matchMedia;
    let ui;
    t.after(() => {
        ui?.destroy(); env.restore();
        if (previous === undefined) delete globalThis.matchMedia; else globalThis.matchMedia = previous;
    });
    globalThis.matchMedia = () => ({ matches: true });
    localStorage.setItem('cosmic-presentation', JSON.stringify({ intensity: 'normal', muted: true }));
    ui = createCosmicUI(new CosmicSimulation(), createCosmicStore());
    assert.equal(ui.settings.shake, true);
});
