import test from 'node:test';
import assert from 'node:assert/strict';
import { createCosmicUI } from '../src/cosmic/ui.js';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { createCosmicStore, resetCosmicProgress } from '../src/cosmic/save.js';
import { research } from '../src/cosmic/data.js';
import {economyMoney} from '../src/cosmic/economyFormat.js';
import {ECONOMY} from '../src/cosmic/economyConfig.js';
import {returnPreparations} from '../src/cosmic/campaign.js';
import {createTestMilestone} from '../src/cosmic/progressionTesting.js';
import {createCraftQueueCard} from '../src/cosmic/craftQueueCard.js';
import {CRAFTING_RECIPE_BY_ID as recipeDefinitions} from '../src/cosmic/craftingRecipes.js';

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
    assert.equal(env.document.getElementById('modal-title').textContent,'Boosts');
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
    assert.equal(env.document.getElementById('goal-label').textContent,'Upgrade Verdara to level 10');
    assert.doesNotMatch(env.document.getElementById('goal-detail').textContent,/Banana/);
    assert.match(env.document.getElementById('goal-detail').textContent,/3× extra discovery profit/);
    assert.equal(panel.querySelector('.department-tabs'),null);
    assert.deepEqual(env.nodes().filter(n=>n.dataset.upgrade).map(n=>n.dataset.upgrade),['value','packaging']);
    assert.equal(panel.querySelector('.bulk-controls'),null);
    assert.equal(panel.querySelector('.inventory-values').children.length,4);
    assert.equal(panel.querySelector('.planet-summary').children.length,1);
    assert.ok(panel.querySelector('.dock-product'));assert.ok(panel.querySelector('.dock-upgrades'));
    assert.ok(env.nodes().some(n=>n.textContent==='Product Level'));assert.ok(env.nodes().some(n=>n.textContent==='Production & Packing'));
});
test('planet controls require the preceding industry milestone instead of cash alone',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});simulation.money=1e30;
    ui=createCosmicUI(simulation,createCosmicStore());ui.selectPlanet('aurora');
    const unlock=env.document.getElementById('planet-panel').querySelector('.planet-unlock');assert.equal(unlock.disabled,true);assert.ok(env.document.getElementById('planet-panel').querySelector('.locked-planet-requirement').textContent.includes(`Fresh Picks Lv ${ECONOMY.expansion.firstPlanetLevel}`));
    unlock.click();assert.equal(simulation.planets.aurora.owned,false);
});

test('the waiting-stock panel shows only local waiting quantities and refreshes without changing the economy',t=>{
    const env=environment(),s=createTestMilestone(5);let ui;t.after(()=>{ui?.destroy();env.restore();});
    const d=s.planets.venus.departments.fruit;
    d.stock=[{productId:'apple',quantity:2300,value:4600},{productId:'banana',quantity:0,value:0},{productId:'strawberry',quantity:.004,value:1}];
    s.crafting.inventory['product:fruit:banana']={quantity:500,value:1000};
    const before=s.capture();ui=createCosmicUI(s,createCosmicStore());
    const panel=env.document.getElementById('planet-panel'),stock=panel.querySelector('.waiting-stock'),list=stock.querySelector('.waiting-stock-list');
    const find=id=>list.children.find(n=>n.dataset.waitingProduct===id);
    assert.deepEqual(s.capture(),before,'The stock display never transfers or reprices goods');
    assert.equal(list.children.length,2);assert.equal(find('fruit:banana'),undefined,'Zero stock and Earth inventory are excluded');
    assert.equal(find('fruit:apple').querySelector('.waiting-stock-quantity').textContent,'2.3K');
    assert.ok(find('fruit:apple').querySelector('img').src.endsWith('/apple.png'));
    assert.equal(find('fruit:strawberry').querySelector('.waiting-stock-quantity').textContent,'<0.01','Positive fractions must not be displayed as zero');
    const apple=find('fruit:apple');list.scrollTop=24;d.stock[0].quantity=1200;d.stock[2].quantity=0;ui.update();
    assert.equal(list.children.length,1);assert.equal(find('fruit:apple'),apple);assert.equal(list.scrollTop,24);
    assert.equal(apple.querySelector('.waiting-stock-quantity').textContent,'1.2K');
    d.stock=[];ui.update();assert.equal(list.hidden,true);assert.equal(stock.querySelector('.waiting-stock-empty').hidden,false);
    ui.selectPlanet('aurora');assert.notEqual(panel.querySelector('.waiting-stock'),stock);
    assert.match(panel.querySelector('.waiting-stock').attributes['aria-label'],/Hearthwyn/);
    ui.selectPlanet('mars');assert.equal(panel.querySelector('.waiting-stock'),null,'Locked worlds do not reveal stock');
    ui.selectPlanet(null);assert.equal(panel.querySelector('.waiting-stock'),null,'Earth keeps its existing interface');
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

test('all research shares one tree and prerequisite navigation selects its node without category switching',t=>{
 const env=environment(),s=createTestMilestone(4);let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.tutorial.enabled=false;const before=s.capture();ui=createCosmicUI(s,createCosmicStore());env.click('Research');
 const picker=env.nodes().find(n=>n.attributes['aria-label']==='Research product branch');assert.equal(picker,undefined);
 const node=id=>env.nodes().find(n=>n.dataset.workshopResearch===id);
 assert.equal(node('recipe-apple-toast-pack').hidden,false);assert.equal(node('recipe-tropical').hidden,false);
 assert.equal(node('recipe-everyday-outfit').hidden,false);
 node('recipe-apple-toast-pack').click();
 const parent=env.nodes().find(n=>n.dataset.researchParent==='recipe-pressed-apple-juice');assert.ok(parent);parent.click();
 assert.equal(node('recipe-pressed-apple-juice').attributes['aria-pressed'],'true');
 assert.deepEqual(s.capture(),before,'Exploring the tree never purchases research');
});

test('icon-only research selection preserves requirements and only a real purchase completes its incoming link',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.planets.venus.departments.fruit.value=1500;s.workshop.unlock(false);
 const cost=s.workshop.researchOffer('recipe-pressed-apple-juice').cost;s.money=cost*10;
 const before=s.capture();ui=createCosmicUI(s,createCosmicStore());env.click('Research');
 const node=id=>env.nodes().find(n=>n.dataset.workshopResearch===id);
 const inspector=()=>env.nodes().find(n=>n.className==='workshop-tree-inspector');
 const board=env.nodes().find(n=>n.className==='workshop-tree-board'),framing=board.style.transform;
 assert.equal(env.nodes().some(n=>n.className==='workshop-stats'),false);
 assert.equal(node('recipe-pressed-apple-juice').textContent,'');
 assert.ok(node('recipe-pressed-apple-juice').querySelector('img'));
 assert.equal(inspector().querySelector('.workshop-detail-ingredients').hidden,false);
 assert.equal(inspector().children[0].className,'workshop-detail-art');
 node('craft-station-2').click();
 assert.equal(inspector().querySelector('.workshop-detail-ingredients').hidden,true);
 assert.ok(inspector().querySelector('.workshop-tech-items').children.length,'Research costs remain visible independently of recipe ingredients');
 assert.equal(inspector().querySelector('.research-buy').disabled,true);
 node('craft-speed-1').click();assert.equal(inspector().querySelector('.workshop-detail-ingredients').hidden,true);
 assert.equal(board.style.transform,framing,'Selecting research never pans or zooms the tree');
 assert.deepEqual(s.capture(),before,'Inspection never spends money or materials');
 node('recipe-pressed-apple-juice').click();
 assert.doesNotMatch(node('recipe-pressed-apple-juice').className,/researched/);
 inspector().querySelector('.research-buy').click();
 assert.equal(s.money,before.money-cost);assert.equal(s.workshop.researchComplete('recipe-pressed-apple-juice'),true);
 assert.match(node('recipe-pressed-apple-juice').className,/researched/);
 assert.equal(env.nodes().find(n=>n.dataset.to==='recipe-pressed-apple-juice'),undefined,'The starting recipe has no artificial incoming link');
 const link=env.nodes().find(n=>n.dataset.to==='recipe-puree');assert.match(link.attributes.class,/ready/);assert.doesNotMatch(link.attributes.class,/complete/);
 assert.equal(node('recipe-puree').attributes['aria-pressed'],'true','Automatic next-research selection still works');
 assert.equal(s.workshop.researchComplete('recipe-puree'),false);
 assert.equal(board.style.transform,framing,'Purchasing research preserves the view too');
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
    assert.equal(simulation.planets.venus.transport,1);assert.equal(simulation.planets.venus.ships.length,1,'Packaging upgrades do not grant free global ships');
});

test('the current quest leads back through meaningful milestones toward the required earlier product',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
    simulation.materialUpgrades=false;simulation.money=1e200;simulation.researched=['production'];
    simulation.planets.venus.departments.fruit.value=ECONOMY.expansion.previousLevel;
    assert.equal(simulation.buyPlanet('aurora'),true);
    simulation.planets.aurora.departments.bakery.value=ECONOMY.expansion.previousLevel;
    simulation.buyPackaging('aurora');
    for(let n=0;n<2;n++){simulation.network.purchase('courier');assert.equal(simulation.network.assign(simulation.logistics.ships.at(-1).id,{source:'aurora',destination:'earth'}).ok,true);}
    simulation.network.upgrade(simulation.logistics.ships[0].id);
    simulation.buyPackaging('venus');
    ui=createCosmicUI(simulation,createCosmicStore());ui.selectPlanet('aurora');
    assert.equal(env.document.getElementById('goal-label').textContent,'Upgrade Verdara to level 1150');
    assert.equal(simulation.nextGoal().targetLevel,1150);
    env.document.getElementById('goal-open').click();
    assert.equal(ui.selectedPlanet,'venus');assert.equal(ui.selectedDepartment,'fruit');
    while(simulation.planets.venus.departments.fruit.value<returnPreparations.cinder[0].level)assert.equal(simulation.buyUpgrade('venus','fruit','level'),true);ui.update();
    assert.ok(simulation.questClaims.includes('return:cinder:venus'));
    assert.equal(simulation.nextGoal().planetId,'cinder');
});

test('HUD balances use two decimals and actions follow the requested vertical order',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
    simulation.recent=[{earned:25.5,planets:{venus:25.5}}];
    ui=createCosmicUI(simulation,createCosmicStore());
    assert.equal(env.document.getElementById('cash').textContent,'$25.00');
    assert.equal(env.document.getElementById('income').textContent,'$25.50/s');
    const actions=env.nodes().find(n=>n.className==='hud-actions');
    assert.deepEqual(actions.children.map(n=>n.id),['fleet-open','research-open','inventory-open','craft-open','data-open']);
    simulation.money=1e30;simulation.recent=[{earned:1000,planets:{venus:1000}}];ui.update();
    assert.equal(env.document.getElementById('cash').textContent,'$1.00e30');
    assert.equal(env.document.getElementById('income').textContent,'$1.00K/s');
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
    assert.equal(panel.querySelector('.discovery-reward').textContent,'NEXT PRODUCT — ×3 EXTRA PROFIT');
    assert.equal(panel.querySelector('.next-product-silhouette'),null);
    for(const label of ['DELIVERED / SEC','POTENTIAL EXPORT','WAITING','IN TRANSIT'])assert.ok(!env.nodes().some(n=>n.textContent===label));
    assert.ok(simulation.report('venus').projected>0);assert.equal(simulation.report('venus').waiting,0);
});

test('discovery feedback names the extra multiplier and labels comparable revenue as an estimate',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
    simulation.money=10000;simulation.planets.venus.departments.fruit.value=9;
    ui=createCosmicUI(simulation,createCosmicStore());
    simulation.buyUpgrade('venus','fruit','level');ui.processEvents(simulation.drainEvents());ui.update();
    assert.match(env.document.getElementById('notice').textContent,/Banana discovered on Verdara/);
    assert.equal(env.nodes().find(n=>n.className==='discovery-profit-gain').textContent,'×3 EXTRA DISCOVERY PROFIT');
    assert.match(env.nodes().find(n=>n.className==='discovery-sale-change').textContent,/\$0\.81 → \$3\.77 per sale/);
    assert.match(env.nodes().find(n=>n.className==='discovery-revenue-change').textContent,/^Same throughput estimate:/);
    assert.equal(env.document.getElementById('income').textContent,'$0.00/s');
    assert.equal(env.document.getElementById('planet-panel').querySelector('.product-level').textContent,'LEVEL 10 / 25');
    assert.equal(env.document.getElementById('planet-panel').querySelector('.next-product-silhouette'),null);
});

test('waiting and in-transit values show inventory without crediting undelivered funds',t=>{
    const env=environment(),simulation=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
    simulation.advance(6);const cash=simulation.money,report=simulation.report('venus');
    assert.ok(report.waitingValue>0&&report.inTransitValue>0);assert.equal(simulation.stats.earned,0);
    ui=createCosmicUI(simulation,createCosmicStore());const inventory=env.document.getElementById('planet-panel').querySelector('.inventory-values');
    assert.equal(inventory.children[1].textContent,economyMoney(report.waitingValue));assert.equal(inventory.children[3].textContent,economyMoney(report.inTransitValue));
    assert.equal(simulation.money,cash);assert.equal(env.document.getElementById('income').textContent,'$0.00/s');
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

test('current ingredients show available and required quantities above a money-only upgrade button',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);ui=createCosmicUI(s,createCosmicStore());
 const card=env.nodes().find(n=>n.dataset.upgrade==='value'),buy=card.querySelector('.buy-button'),material=card.querySelector('.current-tier-material');
 assert.equal(card.querySelector('.materials-inspect'),null);assert.equal(card.querySelector('.next-tier-material'),null);assert.equal(card.querySelector('.upgrade-tier-level'),null);
 assert.equal(material.dataset.material,'product:fruit:apple');assert.equal(material.querySelector('.upgrade-material-name').textContent,'Apple');assert.equal(material.querySelector('strong').textContent,'0 / 9');assert.equal(buy.disabled,true);
 assert.equal(material.querySelector('img').src,'./assets/products-v2/apple.png');assert.equal(buy.children.length,0);assert.match(buy.textContent,/^UPGRADE/);
 s.crafting.inventory['product:fruit:apple']={quantity:18,value:18};s.money=s.quote('venus','fruit','level',10).cost;ui.update();
 assert.equal(material.querySelector('strong').textContent,'18 / 9');assert.equal(buy.disabled,false);
 buy.click();assert.equal(material.querySelector('strong').textContent,'9 / 9');
 buy.click();assert.equal(material.querySelector('strong').textContent,'0 / 9');assert.equal(buy.disabled,true);assert.equal(s.planets.venus.departments.fruit.value,502);
});

test('the product image is passive, its description replaces production, and grid selection still works',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);ui=createCosmicUI(s,createCosmicStore());
 const panel=env.document.getElementById('planet-panel'),image=panel.querySelector('.product-illustration'),before=s.workshop.primaryProduct('venus').product;
 assert.equal(image.attributes.role,undefined);image.click();assert.equal(env.document.getElementById('modal').hidden,true);
 assert.equal(panel.querySelector('.production-meter'),null);assert.equal(panel.querySelector('.product-description').textContent,before.description);
 const previous=panel.querySelectorAll('.product-page-arrow')[0];while(!previous.disabled)previous.click();
 const tile=env.nodes().find(n=>n.dataset.productChoice==='banana');tile.click();
 assert.equal(s.workshop.primaryProduct('venus').product.id,'banana');assert.equal(panel.querySelector('.product-copy').querySelector('h3').textContent,'Banana');
 assert.equal(panel.querySelector('.product-description').textContent,s.workshop.primaryProduct('venus').product.description);
});

test('the current ingredient list tracks actual purchase requirements across tier transitions',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);ui=createCosmicUI(s,createCosmicStore());
 const card=env.nodes().find(n=>n.dataset.upgrade==='value');
 for(const level of [499,500,600,800,1050,2050,3100,4200]){
  s.planets.venus.departments.fruit.value=level;ui.update();
  const expected=s.upgradeOffer('venus','fruit','value',1).requirements;
  assert.equal(card.querySelector('.upgrade-current-materials').hidden,expected.length===0);
  assert.deepEqual(card.querySelectorAll('.current-tier-material').map(n=>n.dataset.material),expected.map(n=>n.id));
  assert.deepEqual(card.querySelectorAll('.upgrade-material-amount').map(n=>n.textContent),expected.map(n=>`${n.held.toLocaleString('en-US',{maximumFractionDigits:2})} / ${n.quantity}`));
 }
 s.planets.venus.departments.fruit.value=10000;ui.update();
 assert.equal(card.querySelector('.upgrade-current-materials').hidden,true);
 assert.equal(card.querySelector('.buy-button').textContent,'MAXED');
 s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;s.planets.aurora.departments.bakery.value=600;ui.selectPlanet('aurora');
 const switched=env.nodes().find(n=>n.dataset.upgrade==='value');
 assert.deepEqual(switched.querySelectorAll('.current-tier-material').map(n=>n.dataset.material),s.quote('aurora','bakery','value').requirements.map(n=>n.id));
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
 ui.selectPlanet(null);env.click('Exports');assert.equal(env.nodes().filter(n=>n.textContent==='LOCKED').length,1);
 s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);ui.update();
 assert.ok(env.nodes().some(n=>n.className==='feature-lock-requirement'&&n.textContent.includes('Level 2,000')));
 env.document.getElementById('modal-close').click();env.document.getElementById('inventory-open').click();assert.equal(env.nodes().some(n=>n.className==='feature-lock'),false);assert.ok(env.nodes().some(n=>n.className==='inventory-columns'));
 env.document.getElementById('modal-close').click();env.document.getElementById('research-open').click();assert.ok(env.nodes().some(n=>n.className==='workshop-tree-board'));
});

test('Craft and Inventory open separate menus without command headings or unrelated tabs',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);
 s.crafting.researched.push('recipe-pressed-apple-juice');
 ui=createCosmicUI(s,createCosmicStore());const before=s.capture();
 env.document.getElementById('craft-open').click();
 assert.equal(env.document.getElementById('modal-title').textContent,'Craft');
 assert.equal(env.nodes().some(n=>n.className==='crafting-nav'||n.textContent==='CORPORATE COMMAND'),false);
 assert.ok(env.nodes().some(n=>n.className==='crafting-subnav'));assert.ok(env.nodes().some(n=>n.className==='crafting-recipe'));
 assert.equal(env.nodes().some(n=>n.className==='inventory-columns'||n.className==='retail-network'),false);
 assert.equal(env.nodes().some(n=>n.className==='crafting-upgrade-materials'||n.className==='recipe-quick'||n.className==='recipe-advanced'),false);
 assert.ok(env.nodes().some(n=>n.attributes['aria-label']==='Search recipes'));
 env.document.getElementById('modal-close').click();env.document.getElementById('inventory-open').click();
 assert.equal(env.document.getElementById('modal-title').textContent,'Inventory');
 assert.ok(env.nodes().some(n=>n.className==='inventory-columns'));
 assert.equal(env.nodes().some(n=>n.textContent==='Autosell everything'),false);
 assert.equal(env.nodes().some(n=>n.className==='crafting-nav'||n.className==='crafting-subnav'||n.className==='crafting-recipe'),false);
 assert.equal(env.document.getElementById('modal-body').querySelectorAll('h3').some(n=>n.textContent==='Inventory'),false);
 assert.equal(ui.selectedPlanet,'venus');assert.deepEqual(s.capture(),before);
 env.document.getElementById('modal-close').click();env.click('Settings');
 assert.equal(env.document.getElementById('modal-title').textContent,'Settings');
});

test('Exports stays locked until the selected planet reaches level 2000', t => {
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.planets.venus.departments.fruit.value=1999;s.workshop.unlock(false);
 s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;s.ensureShips('aurora');
 ui=createCosmicUI(s,createCosmicStore());ui.selectPlanet(null);env.click('Exports');
 assert.ok(env.nodes().some(n=>n.className==='feature-lock-requirement'&&n.textContent.includes('Verdara')&&n.textContent.includes('2,000')));
 assert.equal(env.nodes().some(n=>n.className==='crafting-exports'),false);
 s.planets.venus.departments.fruit.value=2000;ui.update();assert.ok(env.nodes().some(n=>n.className==='crafting-exports'));
 const select=env.nodes().find(n=>n.attributes['aria-label']==='Production planet');select.value='aurora';select.dispatchEvent(new Event('change'));
 assert.ok(env.nodes().some(n=>n.className==='feature-lock-requirement'&&n.textContent.includes('Hearthwyn')&&n.textContent.includes('2,000')));
 assert.equal(env.nodes().some(n=>n.className==='crafting-exports'),false);
 assert.equal(env.nodes().some(n=>n.tagName==='button'&&n.textContent==='Apply production allocation'),false);
 s.planets.aurora.departments.bakery.value=2000;ui.update();assert.ok(env.nodes().some(n=>n.className==='crafting-exports'));
});

test('Craft searches researched recipes across planets without dropdowns or changing production',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.planets.venus.departments.fruit.value=500;s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;s.planets.aurora.departments.bakery.value=500;s.workshop.unlock(false);
 s.crafting.researched=['recipe-pressed-apple-juice','recipe-apple-toast-pack'];
 ui=createCosmicUI(s,createCosmicStore());ui.selectPlanet('aurora');const before=s.capture();
 env.document.getElementById('craft-open').click();
 const ids=()=>env.nodes().filter(n=>n.className==='crafting-recipe').map(n=>n.dataset.recipe);
 assert.equal(env.nodes().some(n=>n.attributes['aria-label']==='Recipe planet'),false);
 assert.ok(ids().includes('crafted:pressed-apple-juice'));assert.ok(ids().includes('crafted:apple-toast-pack'));
 let search=env.nodes().find(n=>n.attributes['aria-label']==='Search recipes');search.value='APPLE JUICE';search.dispatchEvent(new Event('input'));
 assert.ok(ids().includes('crafted:pressed-apple-juice'));assert.ok(!ids().includes('crafted:apple-toast-pack'));
 search=env.nodes().find(n=>n.attributes['aria-label']==='Search recipes');search.value='toast';search.dispatchEvent(new Event('input'));
 assert.ok(ids().includes('crafted:apple-toast-pack'));assert.ok(!ids().includes('crafted:pressed-apple-juice'));
 assert.equal(env.document.getElementById('modal-title').textContent,'Craft');assert.equal(ui.selectedPlanet,'aurora');assert.deepEqual(s.capture(),before);
});

test('the clean Craft action uses the entered quantity, updates ingredient totals and queues exactly one job',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.planets.venus.departments.fruit.value=500;s.workshop.unlock(false);s.crafting.researched=['recipe-pressed-apple-juice'];
 const inputs=recipeDefinitions['crafted:pressed-apple-juice'].ingredients[0].quantity*3;
 s.crafting.inventory['product:fruit:apple']={quantity:inputs,value:24};
 ui=createCosmicUI(s,createCosmicStore());env.document.getElementById('craft-open').click();
 const card=env.nodes().find(n=>n.dataset.recipe==='crafted:pressed-apple-juice'),input=card.querySelector('input');
 input.value=3;input.dispatchEvent(new Event('input'));
 assert.equal(card.querySelector('.recipe-ingredient').querySelector('strong').textContent,`${inputs} / ${inputs}`);
 const actions=card.querySelectorAll('button');assert.equal(actions.length,1);assert.equal(actions[0].textContent,'Craft');assert.equal(actions[0].disabled,false);
 actions[0].click();assert.equal(s.crafting.queue.length,1);assert.equal(s.crafting.queue[0].batches,3);assert.equal(s.crafting.queue[0].status,'running');
 assert.equal(s.crafting.inventory['product:fruit:apple'],undefined);
});

test('illustrated queue cards track committed ingredients, shortages, remaining batches and real cancellation',t=>{
 const env=environment(),s=createTestMilestone(7);let ui;t.after(()=>{ui?.destroy();env.restore();});
 const apple='product:fruit:apple',juice='crafted:pressed-apple-juice',puree='crafted:strawberry-puree';
 const inputs=recipeDefinitions[juice].ingredients[0].quantity;
 s.tutorial.enabled=false;s.workshop.toggleAllAutosell(false);s.crafting.inventory[apple]={quantity:inputs*3,value:120};
 assert.equal(s.workshop.enqueue(juice,3),true);assert.equal(s.workshop.enqueue(juice,1),true);assert.equal(s.workshop.enqueue(puree,2),true);
 const [active,waiting,shortage]=s.crafting.queue,before=s.capture();
 ui=createCosmicUI(s,createCosmicStore());env.click('Craft');
 const recipe=env.nodes().find(n=>n.dataset.recipe===juice),artwork=recipe.querySelector('.recipe-heading').querySelector('img').src;
 env.click('Craft Queue');
 const card=id=>env.nodes().find(n=>n.dataset.craftJob===id),ingredient=n=>n.querySelector('.recipe-ingredient').querySelector('strong');
 assert.ok(card(active.id).className.includes('crafting-recipe'));
 assert.equal(card(active.id).querySelector('.recipe-heading').querySelector('img').src,artwork);
 assert.equal(card(active.id).querySelector('h3').textContent,'Pressed Apple Juice');
 assert.equal(card(active.id).querySelector('.craft-job-batches').textContent,'3');
 assert.equal(card(active.id).querySelector('.craft-job-items').textContent,'24');
 assert.equal(ingredient(card(active.id)).textContent,String(inputs*3));
 assert.equal(card(active.id).querySelector('.recipe-ingredient-heading').querySelector('small').textContent,'Committed');
 assert.equal(card(waiting.id).querySelector('.craft-job-status').textContent,'Needs ingredients');
 assert.equal(ingredient(card(waiting.id)).textContent,`0 / ${inputs}`);
 assert.equal(card(shortage.id).querySelector('.recipe-ingredient').querySelector('img').alt,'Strawberry');
 assert.deepEqual(s.capture(),before,'Opening either page never consumes ingredients');
 s.advance(active.secondsPerBatch+.25);ui.update();
 assert.equal(card(active.id).querySelector('.craft-job-batches').textContent,'2');
 assert.equal(card(active.id).querySelector('.craft-job-items').textContent,'16');
 assert.equal(ingredient(card(active.id)).textContent,String(inputs*2));
 assert.ok(card(active.id).querySelector('progress').value>0);
 assert.equal(s.crafting.inventory[juice].quantity,8);
 card(waiting.id).querySelector('.craft-job-cancel').click();assert.equal(card(waiting.id),undefined);
 card(active.id).querySelector('.craft-job-cancel').click();assert.equal(card(active.id),undefined);
 assert.equal(s.crafting.inventory[apple].quantity,inputs*2);assert.equal(s.crafting.inventory[juice].quantity,8);
 assert.ok(card(shortage.id),'Other jobs remain in the queue');
});

test('queue cards show saved recipe inputs, output and time instead of repricing active batches',t=>{
 const env=environment(),s=createTestMilestone(7);t.after(()=>env.restore());
 const job={id:100,recipe:'crafted:pressed-apple-juice',status:'running',batches:3,startedAt:s.elapsed,endsAt:s.elapsed+27,secondsPerBatch:9,
  recipeSnapshot:{ingredients:[{id:'product:fruit:apple',quantity:2}],output:5}};
 const before=s.capture(),card=createCraftQueueCard(s,job).element;
 assert.equal(card.querySelector('.craft-job-items').textContent,'15');
 assert.equal(card.querySelector('.recipe-ingredient').querySelector('strong').textContent,'6');
 assert.equal(card.querySelector('.craft-job-next').textContent,'Next 5 · 9s');
 assert.equal(card.querySelector('.craft-job-total').textContent,'27s remaining');
 assert.deepEqual(s.capture(),before);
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


test('the real Fleet UI buys an unassigned ship and confirms an exclusive route',t=>{
 const env=environment(),s=new CosmicSimulation();s.money=1e9;let ui;t.after(()=>{ui?.destroy();env.restore();});
 ui=createCosmicUI(s,createCosmicStore());env.click('Fleet');
 assert.equal(env.document.getElementById('modal-title').textContent,'Fleet');
 env.click('Buy ships');const buy=env.nodes().find(n=>n.dataset.shipClass==='courier').querySelector('button');
 assert.ok(buy);buy.click();assert.equal(s.logistics.ships.length,2);assert.equal(s.logistics.ships[1].source,null);
 env.click('My ships');const vessel=env.nodes().find(n=>n.dataset.fleetShip==='2');vessel.click();
 const fields=env.nodes().filter(n=>n.className==='network-field');
 const set=(label,value)=>{const select=fields.find(n=>n.children[0].textContent===label).children[1];select.value=value;select.dispatchEvent(new Event('change'));};
 const start=env.nodes().find(n=>n.textContent==='Start job');assert.equal(start.disabled,true,'A new ship does not choose a job itself');
 set('Job','export:venus');env.click('Start job');
 assert.equal(s.network.assigned('venus').length,2);assert.equal(s.logistics.ships[1].availableAt,300);
 ui.update();assert.equal(env.nodes().find(n=>n.textContent==='Confirm job').disabled,true);
});

test('fleet parking is available in flight and does not change cargo or revenue',t=>{
 const env=environment(),s=new CosmicSimulation();s.advance(5);let ui;t.after(()=>{ui?.destroy();env.restore();});
 const ship=s.logistics.ships[0],items=structuredClone(ship.items),cash=s.money;
 ui=createCosmicUI(s,createCosmicStore());env.click('Fleet');env.click('Pause ship');
 assert.equal(ship.parked,true);assert.deepEqual(ship.items,items);assert.equal(s.money,cash);
 s.advance(30);ui.update();assert.equal(ship.state,'loading');
 assert.ok(env.nodes().find(n=>n.textContent==='Resume ship'));
});

test('supply requests require the player to choose a ship and confirm, without managing stock',t=>{
 const env=environment(),s=createTestMilestone(7);let ui;t.after(()=>{ui?.destroy();env.restore();});
 const before=structuredClone({ships:s.logistics.ships,inventory:s.crafting.inventory,allocations:s.crafting.allocations,targets:s.crafting.targets,money:s.money});
 ui=createCosmicUI(s,createCosmicStore());env.click('Fleet');env.click('Supply requests');
 const request=env.nodes().find(n=>n.dataset.supplyPlanet==='venus');assert.ok(request);
 request.querySelector('button').click();
 assert.ok(env.nodes().some(n=>n.textContent==='Select a ship'));
 assert.deepEqual(s.logistics.ships,before.ships,'The UI never picks or assigns a ship');
 const chosen=s.logistics.ships.find(ship=>ship.type==='hauler'&&!ship.source);assert.ok(chosen);
 env.nodes().find(n=>n.dataset.fleetShip===String(chosen.id)).click();
 assert.equal(chosen.source,null);assert.equal(env.nodes().find(n=>n.textContent==='Start job').disabled,false);
 assert.deepEqual(s.crafting.inventory,before.inventory);assert.deepEqual(s.crafting.allocations,before.allocations);assert.deepEqual(s.crafting.targets,before.targets);assert.equal(s.money,before.money);
 env.click('Start job');assert.equal(chosen.source,'earth');assert.equal(chosen.destination,'venus');assert.equal(chosen.mode,'supply');
});

test('shipyard shows five specific hull roles and refresh never buys, upgrades or assigns ships',t=>{
 const env=environment(),s=createTestMilestone(7);let ui;t.after(()=>{ui?.destroy();env.restore();});
 ui=createCosmicUI(s,createCosmicStore());env.click('Fleet');env.click('Buy ships');
 const hulls=env.nodes().filter(n=>n.dataset.shipClass);assert.equal(hulls.length,5);
 for(const hull of hulls){assert.ok(hull.querySelector('.fleet-role').textContent);assert.ok(hull.querySelector('.fleet-cargo-types').textContent.includes('Suited to:'));}
 const before=structuredClone({ships:s.logistics.ships,inventory:s.crafting.inventory,targets:s.crafting.targets,allocations:s.crafting.allocations,money:s.money});
 for(let i=0;i<20;i++)ui.update();
 assert.deepEqual({ships:s.logistics.ships,inventory:s.crafting.inventory,targets:s.crafting.targets,allocations:s.crafting.allocations,money:s.money},before);
});


test('component propulsion research uses its artwork and real benefit instead of an invalid station count',t=>{
 const env=environment(),s=new CosmicSimulation();let ui;t.after(()=>{ui?.destroy();env.restore();});
 s.planets.venus.departments.fruit.value=1500;s.workshop.unlock(false);
 ui=createCosmicUI(s,createCosmicStore());env.click('Research');
 const card=env.nodes().find(n=>n.dataset.workshopResearch==='network-curvature');assert.ok(card);card.click();
 const benefit=env.nodes().find(n=>n.className==='workshop-tech-benefit');
 assert.match(benefit.textContent,/CURVATURE PROPULSION/);assert.doesNotMatch(benefit.textContent,/NaN|undefined|Stations/);
 assert.ok(env.nodes().some(n=>n.tagName==='img'&&n.src?.endsWith('crafted-logistics-v2/curvature-core.png')));
});
