import test from 'node:test';
import assert from 'node:assert/strict';
import { createCosmicUI } from '../src/cosmic/ui.js';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { createCosmicStore, resetCosmicProgress } from '../src/cosmic/save.js';
import { research } from '../src/cosmic/data.js';
import {economyMoney} from '../src/cosmic/economyFormat.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {returnPreparations} from '../src/cosmic/campaign.js';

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
            this.value = '';
            this.hidden = false;
            this.disabled = false;
        }
        append(...nodes) { for (const node of nodes) { node.parentElement = this; this.children.push(node); } }
        contains(node) { return node === this || flatten(this).includes(node); }
        remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(n => n !== this); }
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

test('saved boosts are accessible through Settings and target activation updates inventory without changing the dock',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;
    t.after(()=>{ui?.destroy();env.restore();});
    simulation.grantBoosts('ui-test',{overdrive:1});
    ui=createCosmicUI(simulation,createCosmicStore(),{});
    const dock=env.nodes().find(n=>n.className==='planet-panel');
    env.click('Settings');env.click('Boost inventory');
    assert.equal(env.document.getElementById('modal-title').textContent,'Saved boosts');
    const buttons=env.nodes().filter(n=>n.tagName==='button'&&n.textContent==='Activate boost');
    assert.equal(buttons.length,4);buttons[0].click();
    assert.equal(simulation.boosts.inventory.market,0);assert.equal(simulation.boosts.active[0].type,'market');
    const target=env.nodes().find(n=>n.tagName==='select'&&n.children.some(c=>c.value==='venus'));
    assert.ok(target);target.value='venus';target.dispatchEvent(new Event('change'));buttons[1].click();
    assert.equal(simulation.boosts.active.find(b=>b.type==='overdrive').planetId,'venus');
    assert.equal(simulation.boosts.inventory.overdrive,0);assert.equal(buttons[1].disabled,true);
    assert.equal(env.nodes().find(n=>n.className==='planet-panel'),dock);
});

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

test('the horizontal dock exposes two upgrade choices, inventory values and no bulk selectors',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
    ui=createCosmicUI(simulation,createCosmicStore());const panel=env.document.getElementById('planet-panel');
    assert.match(env.document.getElementById('goal-label').textContent,/discover Orange at Lv 25/);
    assert.equal(panel.querySelector('.department-tabs'),null);
    assert.deepEqual(env.nodes().filter(n=>n.dataset.upgrade).map(n=>n.dataset.upgrade),['value','packaging']);
    assert.equal(panel.querySelector('.bulk-controls'),null);
    assert.equal(panel.querySelector('.inventory-values').children.length,4);
    assert.equal(panel.querySelector('.planet-summary').children.length,1);
    assert.ok(panel.querySelector('.dock-product'));assert.ok(panel.querySelector('.dock-upgrades'));
    assert.ok(env.nodes().some(n=>n.textContent==='Product Level'));assert.ok(env.nodes().some(n=>n.textContent==='Packaging & Shipping'));
});
test('planet controls require the preceding industry milestone instead of cash alone',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});simulation.money=1e30;
    ui=createCosmicUI(simulation,createCosmicStore());ui.selectPlanet('aurora');
    const unlock=env.document.getElementById('planet-panel').querySelector('.planet-unlock');assert.equal(unlock.disabled,true);assert.ok(env.document.getElementById('planet-panel').querySelector('.locked-planet-requirement').textContent.includes(`Fresh Picks Lv ${ECONOMY.expansion.firstPlanetLevel}`));
    unlock.click();assert.equal(simulation.planets.aurora.owned,false);
});
test('all systems can be previewed while locked planets hide their product and economic details',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});ui=createCosmicUI(simulation,createCosmicStore());
    const before=simulation.capture();ui.selectPlanet('mars');assert.equal(ui.selectedPlanet,'mars');assert.deepEqual(simulation.capture(),before);
    const panel=env.document.getElementById('planet-panel');assert.ok(panel.querySelector('.locked-planet-product'));assert.equal(panel.querySelector('.product-value'),null);assert.equal(panel.querySelector('.inventory-values'),null);assert.equal(panel.querySelector('.locked-departments'),null);assert.equal(panel.querySelector('.production-product-icon'),null);
    const unlock=env.document.getElementById('planet-panel').querySelector('.planet-unlock');assert.equal(unlock.disabled,true);assert.match(unlock.textContent,/Establish/);assert.ok(!unlock.textContent.includes('CURVATURE'));
});
test('upgrade and research controls show the same affordability as actual quotes',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});ui=createCosmicUI(simulation,createCosmicStore());
    const buy=env.nodes().find(n=>n.dataset.upgrade==='value').querySelector('.buy-button');simulation.money=0;ui.update();assert.equal(buy.dataset.affordable,'false');
    simulation.money=simulation.quote('venus','fruit','value').cost;ui.update();assert.equal(buy.dataset.affordable,'true');assert.equal(buy.attributes['aria-description'],'Available to buy');
    simulation.planets.venus.departments.fruit.value=750;simulation.workshop.unlock(false);simulation.money=simulation.workshop.researchOffer('craft-speed-1').cost;ui.update();assert.equal(env.document.getElementById('research-open').dataset.affordable,'true');
    simulation.money=0;ui.update();assert.equal(env.document.getElementById('research-open').dataset.affordable,'false');
});

test('Research shows only workshop branches and Earth has no prestige action', t => {
 const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});ui=createCosmicUI(simulation,createCosmicStore());
 env.click('Research');assert.ok(env.nodes().some(n=>n.className==='workshop-research'));
 assert.equal(env.nodes().some(n=>n.className==='corporate-research'||n.className==='research-list'),false);
 assert.equal(env.nodes().some(n=>/Prestige|Galaxy charter/.test(n.textContent)),false);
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


test('the Packaging & Shipping button buys exactly one milestone per click',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});simulation.money=1e20;
    ui=createCosmicUI(simulation,createCosmicStore());
    const button=env.nodes().find(n=>n.dataset.upgrade==='packaging').querySelector('button');
    const before=simulation.money,cost=simulation.packagingOffer('venus').cost;
    assert.match(button.textContent,/^UPGRADE/);button.click();
    assert.equal(simulation.planets.venus.packaging,1);assert.equal(simulation.money,before-cost);
    assert.equal(simulation.planets.venus.transport,2);assert.equal(simulation.planets.venus.ships.length,2);
});

test('the current quest takes players from the newest planet back to its required earlier product',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
    simulation.materialUpgrades=false;simulation.money=1e200;simulation.researched=['production'];
    simulation.planets.venus.departments.fruit.value=ECONOMY.expansion.previousLevel;
    assert.equal(simulation.buyPlanet('aurora'),true);
    simulation.planets.aurora.departments.bakery.value=ECONOMY.expansion.previousLevel;
    simulation.buyPackaging('aurora');
    ui=createCosmicUI(simulation,createCosmicStore());ui.selectPlanet('aurora');
    assert.match(env.document.getElementById('goal-label').textContent,/Return to Verdara:/);
    env.document.getElementById('next-goal').click();
    assert.equal(ui.selectedPlanet,'venus');assert.equal(ui.selectedDepartment,'fruit');
    while(simulation.planets.venus.departments.fruit.value<returnPreparations.cinder[0].level)assert.equal(simulation.buyUpgrade('venus','fruit','level'),true);ui.update();
    assert.ok(simulation.questClaims.includes('return:cinder:venus'));
    assert.equal(simulation.nextGoal().planetId,'cinder');
});

test('the management dock shows actual income and the next separate discovery reward',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
    simulation.recent=[{earned:12.75,planets:{venus:12.75}}];
    ui=createCosmicUI(simulation,createCosmicStore());
    const panel=env.document.getElementById('planet-panel');
    assert.equal(panel.querySelector('.planet-earnings').querySelector('strong').textContent,'$12.75/s');
    assert.equal(env.document.getElementById('income').textContent,'$12.75/s');
    assert.equal(panel.querySelector('.product-value').textContent,'$0.75 / unit');
    assert.equal(panel.querySelector('.product-level').textContent,'LEVEL 1 / 10');
    assert.equal(panel.querySelector('.discovery-reward').textContent,'NEXT PRODUCT — ×2 EXTRA PROFIT');
    assert.ok(panel.querySelector('.next-product-silhouette').src.includes('banana'));
    for(const label of ['DELIVERED / SEC','POTENTIAL EXPORT','WAITING','IN TRANSIT'])assert.ok(!env.nodes().some(n=>n.textContent===label));
    assert.ok(simulation.report('venus').projected>0);assert.equal(simulation.report('venus').waiting,0);
});

test('discovery feedback names the extra multiplier and labels comparable revenue as an estimate',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
    simulation.money=10000;simulation.planets.venus.departments.fruit.value=9;
    ui=createCosmicUI(simulation,createCosmicStore());
    simulation.buyUpgrade('venus','fruit','level');ui.processEvents(simulation.drainEvents());ui.update();
    assert.equal(env.nodes().find(n=>n.className==='discovery-profit-gain').textContent,'×2 EXTRA DISCOVERY PROFIT');
    assert.match(env.nodes().find(n=>n.className==='discovery-sale-change').textContent,/\$1\.03 → \$3\.19 per sale/);
    assert.match(env.nodes().find(n=>n.className==='discovery-revenue-change').textContent,/^Same throughput estimate:/);
    assert.equal(env.document.getElementById('income').textContent,'$0/s');
    assert.equal(env.document.getElementById('planet-panel').querySelector('.product-level').textContent,'LEVEL 10 / 25');
    assert.ok(env.document.getElementById('planet-panel').querySelector('.next-product-silhouette').src.includes('orange'));
});

test('waiting and in-transit values show inventory without crediting undelivered funds',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
    simulation.advance(6);const cash=simulation.money,report=simulation.report('venus');
    assert.ok(report.waitingValue>0&&report.inTransitValue>0);assert.equal(simulation.stats.earned,0);
    ui=createCosmicUI(simulation,createCosmicStore());const inventory=env.document.getElementById('planet-panel').querySelector('.inventory-values');
    assert.equal(inventory.children[1].textContent,economyMoney(report.waitingValue));assert.equal(inventory.children[3].textContent,economyMoney(report.inTransitValue));
    assert.equal(simulation.money,cash);assert.equal(env.document.getElementById('income').textContent,'$0/s');
});

test('switching planets cancels an active level hold and binds both cards to the new planet',t=>{
    t.mock.timers.enable({apis:['setTimeout','Date']});
    const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});s.money=1e20;
    s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;s.ensureShips('aurora');
    ui=createCosmicUI(s,createCosmicStore());const b=env.nodes().find(n=>n.dataset.upgrade==='value').querySelector('.buy-button');
    b.dispatchEvent(Object.assign(new Event('pointerdown',{cancelable:true}),{button:0,pointerId:1,isPrimary:true}));
    assert.equal(s.planets.venus.departments.fruit.value,2);ui.selectPlanet('aurora');t.mock.timers.tick(2000);
    assert.equal(s.planets.venus.departments.fruit.value,2);assert.equal(s.planets.aurora.departments.bakery.value,1);
    env.nodes().find(n=>n.dataset.upgrade==='packaging').querySelector('button').click();
    assert.equal(s.planets.aurora.packaging,1);assert.equal(s.planets.venus.packaging,0);
});

test('material requirements render inside the purchase button and the inspector is a separate button',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);ui=createCosmicUI(s,createCosmicStore());
 const card=env.nodes().find(n=>n.dataset.upgrade==='value'),buy=card.querySelector('.buy-button'),inspect=card.querySelector('.materials-inspect'),cost=buy.querySelector('.buy-material-cost');
 assert.equal(inspect.tagName,'button');assert.equal(inspect.textContent,'Materials & next band');assert.equal(cost.dataset.material,'product:fruit:apple');assert.equal(cost.querySelector('img').src,'./assets/products-v2/apple.png');assert.equal(cost.children.at(-1).textContent,'\u00d73');assert.equal(buy.disabled,true);
});


test('unavailable feature pages show only the lock and requirement, then open after unlocking', t => {
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});ui=createCosmicUI(s,createCosmicStore());
 for(const id of ['research-open','inventory-open','craft-open']){
  env.document.getElementById(id).click();
  assert.equal(env.nodes().filter(n=>n.textContent==='LOCKED').length,1);
  assert.ok(env.nodes().some(n=>n.className==='feature-lock-requirement'&&n.textContent.includes('Level 500')));
  assert.equal(env.nodes().some(n=>n.className==='workshop-tree-board'||n.className==='crafting-recipe'||n.className==='inventory-columns'),false);
  env.document.getElementById('modal-close').click();
 }
 env.document.getElementById('craft-open').click();env.click('Exports');assert.equal(env.nodes().filter(n=>n.textContent==='LOCKED').length,1);
 s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);ui.update();
 assert.ok(env.nodes().some(n=>n.className==='feature-lock-requirement'&&n.textContent.includes('Level 2,000')));
 env.click('Inventory');assert.equal(env.nodes().some(n=>n.className==='feature-lock'),false);assert.ok(env.nodes().some(n=>n.className==='inventory-columns'));
 env.document.getElementById('modal-close').click();env.document.getElementById('research-open').click();assert.ok(env.nodes().some(n=>n.className==='workshop-tree-board'));
});

test('Exports stays locked until the selected planet reaches level 2000', t => {
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.planets.venus.departments.fruit.value=1999;s.workshop.unlock(false);
 s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;s.ensureShips('aurora');
 ui=createCosmicUI(s,createCosmicStore());env.document.getElementById('craft-open').click();env.click('Exports');
 assert.ok(env.nodes().some(n=>n.className==='feature-lock-requirement'&&n.textContent.includes('Verdara')&&n.textContent.includes('2,000')));
 assert.equal(env.nodes().some(n=>n.className==='crafting-exports'),false);
 s.planets.venus.departments.fruit.value=2000;ui.update();assert.ok(env.nodes().some(n=>n.className==='crafting-exports'));
 const select=env.nodes().find(n=>n.attributes['aria-label']==='Production planet');select.value='aurora';select.dispatchEvent(new Event('change'));
 assert.ok(env.nodes().some(n=>n.className==='feature-lock-requirement'&&n.textContent.includes('Hearthwyn')&&n.textContent.includes('2,000')));
 assert.equal(env.nodes().some(n=>n.className==='crafting-exports'),false);
 assert.equal(env.nodes().some(n=>n.tagName==='button'&&n.textContent==='Apply production allocation'),false);
 s.planets.aurora.departments.bakery.value=2000;ui.update();assert.ok(env.nodes().some(n=>n.className==='crafting-exports'));
});


test('map navigation exposes every system and selects locked worlds without unlocking them', t => {
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});ui=createCosmicUI(s,createCosmicStore());
 const picker=env.nodes().find(n=>n.attributes['aria-label']==='Star system'),before=s.capture();
 assert.equal(picker.children.length,10);assert.equal(env.nodes().filter(n=>n.dataset.mapPlanet).length,3);
 for(const option of picker.children){
  picker.value=option.value;picker.dispatchEvent(new Event('change'));
  const shortcuts=env.nodes().filter(n=>n.dataset.mapPlanet);assert.equal(shortcuts.length,3);
  for(const shortcut of shortcuts){shortcut.click();assert.equal(ui.selectedPlanet,shortcut.dataset.mapPlanet);}
 }
 assert.deepEqual(s.capture(),before);
});

test('Planet view setting switches and persists without changing gameplay or selection',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 ui=createCosmicUI(s,createCosmicStore());let fits=0;ui.bindScene({fit(){fits++;},focus(){}});ui.selectPlanet('mars');
 const before=s.capture();env.click('Settings');const select=env.document.getElementById('map-view');
 assert.equal(select.value,'system');select.value='all';select.dispatchEvent(new Event('change'));
 assert.equal(ui.settings.mapView,'all');assert.equal(JSON.parse(localStorage.getItem('cosmic-presentation')).mapView,'all');assert.equal(fits,1);
 assert.equal(env.nodes().find(n=>n.className==='map-destinations').hidden,true);assert.equal(ui.selectedPlanet,'mars');assert.deepEqual(s.capture(),before);
 ui.destroy();ui=createCosmicUI(s,createCosmicStore());assert.equal(ui.settings.mapView,'all');
 env.click('Settings');const restored=env.document.getElementById('map-view');restored.value='system';restored.dispatchEvent(new Event('change'));
 assert.equal(ui.settings.mapView,'system');assert.equal(env.nodes().find(n=>n.className==='map-destinations').hidden,false);assert.deepEqual(s.capture(),before);
});
