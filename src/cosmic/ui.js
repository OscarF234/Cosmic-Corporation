import {createTutorialUI} from './tutorialUI.js';
import {createProgressionTestingUI} from './progressionTestingUI.js';
import {createFleetUI,planetNetworkSummary} from './fleetUI.js';
import {materialIcon} from './materialArt.js';
import {createProductionPicker} from './productionPicker.js';
import {createProductShelf} from './productShelf.js';
import {createWaitingStock} from './waitingStockUI.js';
import {createCraftingUI} from './craftingUI.js';
import {createCraftingResearchUI} from './craftingResearchUI.js';
import {CRAFTING as CRAFTING} from './craftingConfig.js';
import { planets, planetById, departmentById, research, galaxyThemes, systems } from "./data.js";

import { productArt, productArtLabel, isProductArtPending } from "./productArt.js";

import { createArtPreview } from "./artPreview.js";

import { planetPortrait } from "./planetArt.js";

import { GameSounds, defaultFeelSettings } from "../game/ui/gameFeel.js";

import { formatNumber } from "../game/ui/formatNumber.js";
import {economyMoney as formatMoney,economyRate,profitFactor,hudMoney,hudRate} from './economyFormat.js';

import { holdToRepeat } from "../game/ui/holdToRepeat.js";

import { captureCosmicSave, validateCosmicSave, migrateLegacy, sealCosmicSave } from "./save.js";
import {FEEL, motionReduced, feelPreferences, UnlockTracker} from "./feelTuning.js";
import {UIFeel} from "./uiFeel.js";
import {goalProgress} from "./goalProgress.js";
import {mapPlanetRevealed} from "./mapProgression.js";
import {purchaseAlerts, markAffordable} from "./purchaseAlerts.js";
import {BackgroundMusic} from "./backgroundMusic.js";
import {PACKAGING,packagingMax} from './packaging.js';
import {BOOSTS} from './boosts.js';
import {PERFORMANCE_MODES} from './performance.js';
import {shortGoalComplete} from './shortGoals.js';
import {goalCompletionText} from './goalMilestones.js';
import {CRAFTING_RECIPE_BY_ID as GOAL_RECIPES} from './craftingRecipes.js';

const el = (tag, cls = "", text = "") => {
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text;
    return e;
};

const button = (text, fn, cls = "") => {
    const b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
};

const moneyRate = economyRate;
const tripTime = seconds => `${seconds.toFixed(seconds < 1 ? 2 : 1)}s`;
const unitMoney = formatMoney;
const quantity = value => value<1000?value.toLocaleString('en-US',{maximumFractionDigits:2}):formatNumber(value);

const cleanType = type => departmentById[type].name;

const symbol = id => ({
    gear: "⚙",
    crystal: "◇",
    cargo: "▣",
    ship: "➤",
    chart: "↗",
    catalog: "▤",
    orbit: "◎",
    warp: "✦",
    galaxy: "✧"
}[id] ?? "◇");

export function createCosmicUI(simulation, store, {save: save, onImport: onImport, onReset: onReset, tester, onboardingReady=()=>true} = {}) {
    const app = document.getElementById("app");
    app.className = "cosmic-app";
    app.innerHTML = `\n    <main class="space-stage"><div id="space-container" role="img" aria-label="Planetary corporation. Select a planet to manage departments. Drag to pan and scroll to zoom."></div><div class="compact-hud"><div class="hud-readouts"><div class="balance" title="Corporate funds"><strong id="cash" aria-label="Corporate funds">$25.00</strong></div><div class="income" title="Actual wholesale and retail income per second"><strong id="income" aria-label="Corporate income">$0.00/s</strong></div></div><div id="next-goal" class="goal-hud"><div class="goal-copy"><span id="goal-label"></span><span id="goal-percent"></span></div><small id="goal-detail" class="goal-detail"></small><div id="goal-track" class="goal-track" role="progressbar" aria-label="Current goal progress" aria-valuemin="0" aria-valuemax="100"><i id="goal-fill"></i></div></div><nav class="hud-actions"><button id="fleet-open">Fleet</button><button id="research-open">Research</button><button id="inventory-open">Inventory</button><button id="craft-open">Craft</button><button id="data-open">Settings</button></nav></div></main>\n    <aside id="planet-panel" class="planet-panel" aria-label="Planet management"></aside>\n    <div id="notice" class="game-notice" role="status" aria-live="polite" hidden></div><div id="discovery" class="discovery" role="status" aria-live="polite" hidden></div>\n    <div id="modal" class="modal-backdrop" hidden><section class="modal-window" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><div><h2 id="modal-title"></h2></div><button id="modal-close" aria-label="Close panel">×</button></header><div id="modal-body"></div></section></div>`;
    const get = id => document.getElementById(id), panel = get("planet-panel"), modal = get("modal"), body = get("modal-body");
    const settings = defaultFeelSettings(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
    settings.intensity='system';
    settings.mapView='system';
    settings.performance='balanced';
    Object.assign(settings,feelPreferences({},motionReduced(settings)));
    try {
        const old = JSON.parse(localStorage.getItem("cosmic-presentation"));
        if (old) {
            if ([ "system", "reduced", "normal", "high" ].includes(old.intensity)) settings.intensity = old.intensity;
            Object.assign(settings,feelPreferences(old,motionReduced(settings)));
            if (Number.isFinite(old.volume)) settings.volume = Math.max(0, Math.min(1, old.volume));
            settings.muted = old.muted === true;
            if(['system','all'].includes(old.mapView))settings.mapView=old.mapView;
            if(Object.hasOwn(PERFORMANCE_MODES,old.performance))settings.performance=old.performance;
        }
    } catch {}
    app.dataset.effects = motionReduced(settings)?'reduced':settings.intensity;
    const sounds = new GameSounds(settings);
    const music = new BackgroundMusic(settings);
    const feel = new UIFeel(settings), unlocks = new UnlockTracker(simulation);
    const ui = {
        simulation: simulation,
        settings: settings,
        sounds: sounds,
        music: music,
        selectedPlanet: "venus",
        selectedDepartment: "fruit",
        bindScene(scene) {
            ui.scene = scene;
            for(const node of scene.nodes?.values?.()??[])
                for(const key of ['text','status','badge'])node[key]?.setFontFamily?.('Bahnschrift, sans-serif');
        },
        selectPlanet: selectPlanet,
        update: update,
        updateProduction: () => {if(modal.hidden&&!document.hidden)productionFrame();},
        processEvents: processEvents,
        notify: notify,
        destroy: destroy
    };
    const productPages=new Map();
    let lastGoal = null,lastUIPeriod=-1;
    let holds = [], productionFrame = () => {}, refreshPanel = () => {}, refreshModal = () => {}, noticeTimer, revealTimer, modalFocus, revealAnimation, disposeModal = () => {};
    let lastLevelFeedback=-Infinity;
    const tutorial=createTutorialUI(simulation,{host:app,resolveTarget:tutorialTarget,
        defer:()=>!modal.hidden||!onboardingReady()||!!document.getElementById('offline-earnings'),onChange:()=>save?.()});
    const testControls=tester?createProgressionTestingUI(app,tester,{notify,replay:()=>tutorial.replay(),afterChange:()=>{
        tutorial.dismiss();resetFeedback();clearTimeout(revealTimer);get('discovery').hidden=true;
        if(ui.scene)ui.scene.lastClock=Date.now();closeModal();selectPlanet('venus');update();
        if(!tester.active){save?.();notify('Returned to your saved corporation.');}
    }}):null;
    function tutorialTarget(selector,reveal=false,step){
        if(reveal&&step?.id==='split'&&!simulation.workshop.canSplit(ui.selectedPlanet)){const world=planets.find(p=>simulation.workshop.canSplit(p.id));if(world)selectPlanet(world.id);}
        if(selector==='planet'){
            const planet=planets.findLast(p=>simulation.planets[p.id].owned);
            if(reveal&&planet&&ui.selectedPlanet!==planet.id)selectPlanet(planet.id);
            const scene=ui.scene,node=scene?.nodes?.get(planet?.id),camera=scene?.cameras?.main;
            const canvas=scene?.game?.canvas?.getBoundingClientRect?.();
            if(node?.image.visible&&camera&&canvas){
                const sx=canvas.width/scene.scale.width,sy=canvas.height/scene.scale.height;
                const x=canvas.left+((node.position.x-camera.midPoint.x)*camera.zoom+camera.width/2)*sx;
                const y=canvas.top+((node.position.y-camera.midPoint.y)*camera.zoom+camera.height/2)*sy;
                const radius=Math.max(20,node.config.radius*camera.zoom*sx);
                if(x>=0&&x<=globalThis.innerWidth&&y>=0&&y<=globalThis.innerHeight)return {x:x-radius,y:y-radius,width:radius*2,height:radius*2};
            }
        }
        const target=selector==='planet'?panel:app.querySelector(selector)??panel;
        // Nearest also checks clipping by the dock's own scroll container.
        if(reveal)target.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
        const r=target.getBoundingClientRect?.();return r?{x:r.left,y:r.top,width:r.width,height:r.height}:null;
    }

    const destinations=el('nav','map-destinations'),systemPicker=el('select'),worldShortcuts=el('div','map-planet-shortcuts');
    destinations.setAttribute('aria-label','Planet navigation');systemPicker.setAttribute('aria-label','Star system');
    for(const system of systems.filter(s=>planets.some(p=>p.system===s.id))){const option=el('option','',system.name);option.value=system.id;systemPicker.append(option);}
    systemPicker.addEventListener('change',()=>selectPlanet(planets.find(p=>p.system===systemPicker.value).id));
    destinations.append(systemPicker,worldShortcuts);get('space-container').parentElement.append(destinations);
    let shortcutSystem='',shortcuts=[];
    function refreshDestinations(){
        destinations.hidden=settings.mapView==='all';
        const system=planetById[ui.selectedPlanet]?.system??planets[0].system;systemPicker.value=system;
        if(shortcutSystem!==system){shortcutSystem=system;worldShortcuts.replaceChildren();shortcuts=planets.filter(p=>p.system===system).map(p=>{const control=button(p.name,()=>selectPlanet(p.id));control.dataset.mapPlanet=p.id;worldShortcuts.append(control);return {planet:p,control};});}
        for(const {planet,control} of shortcuts){control.dataset.owned=String(simulation.planets[planet.id].owned);control.setAttribute('aria-pressed',String(ui.selectedPlanet===planet.id));control.setAttribute('aria-label',`${planet.name}${simulation.planets[planet.id].owned?'':', locked'}`);}
    }
    const unlockAudio = () => { sounds.unlock(); music.unlock(); };
    document.addEventListener("pointerdown", unlockAudio, {
        capture: true
    });
    document.addEventListener("keydown", unlockAudio, {
        capture: true
    });
    function stopHolds() {
        holds.forEach((h => h.destroy()));
        holds = [];
    }
    function changed() {
        save?.();
        processEvents(simulation.drainEvents());
        update();
    }
    function notify(message, error = false) {
        const n = get("notice");
        n.textContent = message;
        n.className = `game-notice${error ? " is-error" : ""}`;
        n.hidden = false;
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout((() => n.hidden = true), 5e3);
    }
    function selectPlanet(id) {
        if (id && !mapPlanetRevealed(simulation, id)) {
            notify("Unknown destination.");
            return;
        }
        ui.selectedPlanet = id;
        ui.selectedDepartment = id ? planetById[id].departments[0] : null;
        renderPanel();
        ui.scene?.focus(id);
        update();
    }
    function stat(label, value) {
        const node = el("div", "mini-stat");
        node.append(el("small", "", label), el("strong", "", value));
        return node;
    }
    function attachUpgrade(parent, kind, label) {
        const card = el("article", "upgrade-unit"), heading = el("div", "upgrade-heading");
        card.dataset.upgrade = kind;
        heading.append(el("strong", "", label));
        const level = el("small");
        heading.append(level);
        const improvement = el("div", "upgrade-improvement"), buy = el("button", "buy-button");
        buy.type = "button";
        card.append(heading, improvement);
        const materialLine=el('section','upgrade-materials upgrade-next-tier'), inspect=button('Next tier',()=>openCrafting('manufacturing'),'materials-inspect');
        const tierHeading=el('div','upgrade-tier-heading'),tierLevel=el('span','upgrade-tier-level'),tierItems=el('div','next-tier-items');
        let costSignature='',tierSignature='';
        if(kind==='value'){
            improvement.title='Sale value per unit before and after upgrading';
            tierHeading.append(inspect,tierLevel);materialLine.append(tierHeading,tierItems);card.append(materialLine);
        }
        card.append(buy);
        parent.append(card);
        const packingValues=[];
        if(kind==='packaging')for(const label of ['Output/min','Hold','Trip/leg']){
            const line=el('div','shipping-benefit'),value=el('span');line.append(el('small','',label),value);improvement.append(line);packingValues.push(value);
        }
        if (kind === 'packaging') buy.addEventListener('click', () => {
            if (simulation.buyPackaging(ui.selectedPlanet)) changed();
        }); else {
            holds.push(holdToRepeat(buy, (() => simulation.buyUpgrade(ui.selectedPlanet, ui.selectedDepartment, kind, 1)), {
                ...PACKAGING.hold,
                onPurchased: () => {
                    changed();
                }
            }));
        }
        return () => {
            const offer = simulation.upgradeOffer(ui.selectedPlanet, ui.selectedDepartment, kind, 1);
            level.textContent = kind==='packaging'?`MILESTONE ${offer.level} / ${packagingMax}${offer.max?'':` → ${offer.nextLevel}`}`
                :`LEVEL ${offer.level}${offer.count ? ` → ${offer.nextLevel}` : ''}`;
            if(kind==='packaging') {
                const values=[[offer.before.rate*60,offer.after.rate*60,quantity],[offer.before.capacity,offer.after.capacity,quantity],[offer.before.seconds,offer.after.seconds,tripTime]];
                values.forEach(([before,after,format],i)=>{const text=offer.max?format(before):`${format(before)} → ${format(after)}`;if(packingValues[i].textContent!==text)packingValues[i].textContent=text;});
            } else {
                feel.number(improvement,[simulation.workshop.primaryProduct(ui.selectedPlanet,offer.level).product.price,simulation.workshop.primaryProduct(ui.selectedPlanet,offer.nextLevel).product.price],values=>`${unitMoney(values[0])} → ${unitMoney(values[1])}`);
            }
            const caption=offer.max?'MAXED':`UPGRADE \u00b7 ${formatMoney(offer.cost)}`;
            const costs=kind==='value'?(offer.requirements??[]):[],signature=JSON.stringify([caption,costs.map(i=>[i.id,i.quantity])]);
            if(signature!==costSignature){
                costSignature=signature;buy.textContent=caption;
                if(costs.length){const badges=el('span','buy-materials');for(const need of costs){const badge=el('span','buy-material-cost');badge.dataset.material=need.id;badge.append(materialIcon(need.id),el('span','',`\u00d7${quantity(need.quantity)}`));badges.append(badge);}buy.append(badges);}
            }
            buy.classList.toggle('has-materials',costs.length>0);
            buy.setAttribute('aria-label',`${caption}${costs.length?'. Requires '+costs.map(i=>`${i.quantity} ${i.name}; ${quantity(i.held)} held`).join(', '):''}`);
            buy.title=kind==='value'?'Click for one level. Hold to purchase faster; stops when released or funds run out.':'Improve local production and packing. Ships are purchased and upgraded in Fleet.';
            if(kind==='value'){
                const tier=simulation.workshop.upcoming(offer.level,ui.selectedPlanet);
                materialLine.hidden=!tier;
                const nextSignature=JSON.stringify(tier);
                if(tier&&nextSignature!==tierSignature){
                    tierSignature=nextSignature;tierItems.replaceChildren();
                    tierLevel.textContent=`Lv ${tier.from}`;materialLine.dataset.tierFrom=String(tier.from);
                    inspect.title='Inspect current and next tier requirements';
                    inspect.setAttribute('aria-label',`Next tier requirements from Level ${tier.from}`);
                    for(const need of simulation.workshop.describe(tier.materials)){
                        const item=el('span','next-tier-material');item.dataset.material=need.id;
                        item.title=`${need.name}: ${quantity(need.quantity)} per upgrade from Level ${tier.from}`;
                        item.setAttribute('aria-label',`${quantity(need.quantity)} ${need.name} per upgrade`);
                        item.append(materialIcon(need.id),el('strong','',`\u00d7${quantity(need.quantity)}`));tierItems.append(item);
                    }
                }
                if(!tier)tierSignature='';
                if(offer.reason)buy.title=offer.reason;
                else if(costs.length)buy.title=costs.map(i=>`${i.name}: ${quantity(i.held)} held / ${quantity(i.quantity)} required`).join(', ');
            }
            buy.disabled = !offer.canBuy;
            markAffordable(buy, offer.canBuy);
        };
    }
    function renderPanel() {
        stopHolds();
        panel.replaceChildren();
        refreshPanel = () => {};
        productionFrame = () => {};
        const id = ui.selectedPlanet;
        panel.dataset.view = id ? (simulation.planets[id].owned ? 'planet' : 'locked') : 'headquarters';
        if (!id) {
            renderHeadquarters();
            return;
        }
        const config = planetById[id], planet = simulation.planets[id];
        panel.style.setProperty("--accent", config.accent);
        const title = el("div", "planet-title"), portrait = el("img");
        portrait.src = planetPortrait(config);
        portrait.alt = config.name;
        const names = el("div");
        names.append(el("h2", "", config.name));
        title.append(portrait, names);
        const overview = el('section', 'planet-overview');
        overview.append(title);
        panel.append(overview);
        if (!planet.owned) {
            overview.append(el('strong','locked-planet-state','LOCKED'));
            const controls=el('div','department-controls'),product=el('section','dock-product'),hero=el('article','product-hero locked-planet-product'),unknown=el('div','locked-product-mark','?'),copy=el('div','locked-product-copy'),upgrades=el('section','dock-upgrades'),pair=el('div','upgrade-pair');
            unknown.setAttribute('aria-hidden','true');copy.setAttribute('aria-hidden','true');
            for(let i=0;i<4;i++)copy.append(el('i','locked-placeholder'));
            hero.append(unknown,copy);hero.setAttribute('aria-label','Undiscovered products');product.append(hero);
            for(const label of ['Product Level','Production & Packing']){const card=el('article','upgrade-unit locked-upgrade'),heading=el('div','upgrade-heading'),placeholder=el('div','locked-placeholder');heading.append(el('strong','',label));placeholder.setAttribute('aria-hidden','true');const buy=button('LOCKED',()=>{},'buy-button');buy.disabled=true;card.append(heading,placeholder,buy);pair.append(card);}
            upgrades.append(pair);controls.append(product,upgrades);panel.append(controls);
            const unlock = button("", (() => {
                if (simulation.buyPlanet(id)) {
                    changed();
                    renderPanel();
                }
            }), "buy-button planet-unlock");
            const requirement=el('p','locked-planet-requirement');overview.append(requirement,unlock);
            refreshPanel = () => {
                const offer = simulation.planetOffer(id);
                requirement.textContent=offer.requirement;
                requirement.hidden=!offer.requirement;
                unlock.textContent = `Establish / ${formatMoney(offer.cost)}`;
                unlock.disabled = !offer.canBuy;
                markAffordable(unlock, offer.canBuy);
            };
            refreshPanel();
            return;
        }
        const summary = el("div", "planet-summary planet-earnings"), actual = stat("PLANET EARNINGS", "$0/s");
        const inventory=el('dl','inventory-values'),waiting=el('dd'),inTransit=el('dd');
        inventory.append(el('dt','','Waiting to ship'),waiting,el('dt','','In transit'),inTransit);
        inventory.title='Stored and travelling goods are not corporate funds. Revenue is earned only after delivery to Earth.';
        actual.title='Actual revenue delivered to Earth, averaged over the last 60 seconds. Newly discovered products earn when their cargo arrives.';
        summary.append(actual);
        overview.append(summary,inventory);
        const networkInfo=button('',()=>openFleet(id),'network-button planet-network-summary');overview.append(networkInfo);
        const updateNetwork=()=>{
            const demand=simulation.network.demand(id);
            networkInfo.textContent=demand.bonusUntil>simulation.elapsed?`Supplies · +${Math.round(demand.activeStrength*100)}%`:'Supplies ↗';
            networkInfo.title=planetNetworkSummary(simulation,id);
            networkInfo.setAttribute('aria-label',`Planetary supplies. ${networkInfo.title}`);
        };
        const waitingStock=createWaitingStock(panel,simulation,{planetId:id});
        const type = ui.selectedDepartment, d = planet.departments[type];
        const controls = el("div", "department-controls");
        panel.append(controls);
        if (!d.owned) {
            const img = el("img", "locked-product-preview");
            img.src = productArt(departmentById[type].catalog[0]);
            img.alt = departmentById[type].catalog[0].name;
            controls.append(img);
            controls.append(el('p', 'panel-note', `Department value \u00d7${departmentById[type].saleMultiplier}.`));
            const buy = button("", (() => {
                if (simulation.buyDepartment(id, type)) {
                    changed();
                    renderPanel();
                }
            }), "buy-button");
            controls.append(buy);
            refreshPanel = () => {
                updateSummary();
                const offer = simulation.departmentOffer(id, type);
                buy.textContent = offer.requirement ? `Next: ${offer.requirement}` : `Open ${cleanType(type)} / ${formatMoney(offer.cost)}`;
                buy.disabled = !offer.canBuy;
                markAffordable(buy, offer.canBuy);
            };
        } else {
            const productSection = el('section', 'dock-product product-browser-layout'), upgradeSection = el('section', 'dock-upgrades');
            controls.append(productSection, upgradeSection);
            const hero = el("article", "product-hero"), productImage = el("img"), details = el("div", "product-copy"), productName = el("h3"), value = el("strong", "product-value"), description = el("p"), artTag = el("small", "art-source");
            productImage.className='product-illustration';description.className='product-description';
            hero.append(productImage, details);
            details.append(productName, value, description);
            productSection.append(hero);
            details.append(artTag);
            const progress = el("div", "discovery-progress"), track = el("div", "progress-track"), fill = el("i"), level = el("strong",'product-level'), next = button("Collection ›", (() => openCollection(type)), "text-button");
            const discoveryHeading=el('div','discovery-heading'),reward=el('strong','discovery-reward');
            const rail=el('div','discovery-rail');
            const progressPercent=el('span','discovery-percent');
            rail.append(track,progressPercent);
            discoveryHeading.append(level,next);
            track.append(fill);
            progress.append(discoveryHeading,reward,rail);
            details.append(progress);
            const shelf=createProductShelf(productSection,simulation,{planetId:id,page:productPages.get(id),
                onPageChange:page=>{if(page===undefined)productPages.delete(id);else productPages.set(id,page);},
                onChange:()=>changed(),onUnavailable:message=>notify(message)});
            const upgrades = el("div", "upgrade-pair");
            upgradeSection.append(upgrades);
            const valueRefresh = attachUpgrade(upgrades, "value", "Product Level");
            const shippingRefresh=attachUpgrade(upgrades,'packaging','Production & Packing');

            let lastProduct = "";
            refreshPanel = () => {
                updateSummary();
                const product=simulation.workshop.primaryProduct(id).product,p=simulation.progress(id,type);
                productImage.title=product.name;
                if (lastProduct !== product.id) {
                    lastProduct = product.id;
                    if (!isProductArtPending(product)) productImage.src = productArt(product);
                    productImage.style.visibility = isProductArtPending(product) ? 'hidden' : 'visible';
                    productImage.alt = product.name;
                    productName.textContent = product.name;
                    description.textContent = product.description??'';description.hidden=!product.description;
                    productName.title = `${product.name}: ${product.description??''}`;
                    artTag.textContent = isProductArtPending(product) ? 'ILLUSTRATION PENDING' : productArtLabel(product);
                    artTag.dataset.pending=String(isProductArtPending(product));
                }
                value.textContent = `${unitMoney(product.price)} / unit`;
                value.title=`Sell value includes ${profitFactor(product.discoveryProfitMultiplier)} extra discovery profit, separate from regular product value and ${profitFactor(product.milestoneMultiplier)} level milestones.`;
                level.textContent = p.next ? `LEVEL ${d.value} / ${p.next.unlockLevel}` : `LEVEL ${d.value} · COLLECTION COMPLETE`;
                const nextReward=p.next?simulation.discoveryReward(id,type,p.next.unlockLevel):null;
                reward.textContent=nextReward?`NEXT PRODUCT — ${profitFactor(nextReward.profitGain)} EXTRA PROFIT`:'ALL 50 PRODUCTS DISCOVERED';
                reward.title=nextReward?`${p.next.name}: an additional ${profitFactor(nextReward.profitGain)} multiplier, stacked separately from regular value growth and level milestones.`:'';
                rail.dataset.complete=String(!p.next);
                fill.style.width = `${p.fraction * 100}%`;
                progressPercent.textContent=`${Math.floor(p.fraction*100)}%`;
                track.setAttribute("role", "progressbar");
                track.setAttribute("aria-label", "Next product discovery");
                track.setAttribute("aria-valuenow", String(Math.round(p.fraction * 100)));
                track.setAttribute("aria-valuemin", "0");
                track.setAttribute("aria-valuemax", "100");
                track.setAttribute('aria-valuetext',p.next?`Level ${d.value} of ${p.next.unlockLevel}. ${Math.floor(p.fraction*100)}% toward the next product. ${profitFactor(nextReward.profitGain)} extra profit.`:'All products discovered');
                valueRefresh();
                shippingRefresh();
                shelf.refresh();
            };
        }
        function updateSummary() {
            updateNetwork();
            waitingStock.refresh();
            const r = simulation.report(id);
            waiting.textContent=formatMoney(r.waitingValue);
            inTransit.textContent=formatMoney(r.inTransitValue);
            actual.querySelector('strong').dataset.compact=String(moneyRate(r.deliveredRate).length>11);
            feel.number(actual.querySelector('strong'),[r.deliveredRate],([rate])=>moneyRate(rate));
        }
        refreshPanel();
    }
    function renderHeadquarters() {
        panel.append(el("h2", "", "Earth"));
        const stats = el("div", "planet-summary");
        panel.append(stats);
        const craftingActions=el('div','crafting-hq-actions');
        craftingActions.append(button('Inventory',()=>openCrafting('inventory')),button('Exports',()=>openCrafting('exports')),button('Craft',()=>openCrafting('manufacturing')),button('Retail',()=>openCrafting('retail')));
        panel.append(craftingActions);
        const destinations=el('select','headquarters-destinations');
        destinations.setAttribute('aria-label','Manage a production planet');
        destinations.add(new Option('Manage a planet…',''));
        for(const config of planets.filter(p=>simulation.planets[p.id].owned))destinations.add(new Option(config.name,config.id));
        destinations.addEventListener('change',()=>{if(destinations.value)selectPlanet(destinations.value);});
        panel.append(destinations);
        refreshPanel = () => {
            stats.replaceChildren(stat("INCOME", moneyRate(simulation.deliveredRate())), stat("WORLDS", `${Object.values(simulation.planets).filter((p => p.owned)).length}/${planets.length}`), stat("TOTAL EARNED", formatMoney(simulation.stats.earned)));
        };
        refreshPanel();
    }
    function openFleet(planetId=null,options={}) {
        showModal('Fleet');body.scrollTop=0;
        const view=createFleetUI(body,simulation,{planetId,onChange:changed,
            onInventory:materialId=>openCrafting('inventory',ui.selectedPlanet??CRAFTING.planet,{focusMaterial:materialId}),
            ...options});refreshModal=view.refresh;disposeModal=view.destroy;
    }
    function openProductionPicker(planetId) {
        showModal(`${planetById[planetId].name} products`);body.scrollTop=0;
        const picker=createProductionPicker(body,simulation,{planetId,onSelect:()=>{
            if(!Object.keys(simulation.crafting.allocations[planetId]??{}).length)productPages.delete(planetId);
            closeModal();changed();
        },onAllocations:()=>openCrafting('exports',planetId)});
        refreshModal=picker.refresh;disposeModal=picker.destroy;
    }
    function openCrafting(tab='manufacturing',planetId=ui.selectedPlanet??CRAFTING.planet,options={}) {
        const titles={inventory:'Inventory',manufacturing:'Craft',exports:'Exports',retail:'Retail'};
        showModal(titles[tab]??'Craft');body.scrollTop=0;
        const view=createCraftingUI(body,simulation,{tab,planetId,onChange:changed,onResearch:openResearch,
            onPageChange:page=>{get('modal-title').textContent=titles[page]??'Craft';},...options});
        refreshModal=view.refresh;disposeModal=view.destroy;
    }
    function showModal(title) {
        tutorial.dismiss();
        disposeModal();disposeModal=()=>{};
        stopHolds();
        if (modal.hidden) modalFocus = document.activeElement;
        get("modal-title").textContent = title;
        body.replaceChildren();
        modal.hidden = false;
        get("space-container").inert = true;
        panel.inert = true;
        get("modal-close").focus();
        refreshModal = () => {};
    }
    function closeModal() {
        disposeModal();disposeModal=()=>{};
        modal.hidden = true;
        body.replaceChildren();
        get("space-container").inert = false;
        panel.inert = false;
        refreshModal = () => {};
        renderPanel();
        modalFocus?.focus?.();
        tutorial.update();
    }
    get("modal-close").addEventListener("click", closeModal);
    modal.addEventListener("click", (event => {
        if (event.target === modal) closeModal();
    }));
    const key = event => {
        if(tutorial.active)return;
        if (modal.hidden) return;
        if (event.key === "Escape") closeModal();
        if (event.key === "Tab") {
            const focus = [ ...modal.querySelectorAll("button,select,input,[tabindex]") ].filter((e => !e.disabled));
            const first = focus[0], last = focus.at(-1);
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    };
    document.addEventListener("keydown", key);
    function openResearch(focusResearch) {
        showModal("Research");
        const workshopResearch=createCraftingResearchUI(body,simulation,{onPurchase:changed,feedback:card=>feel.upgrade(card,'research'),focusResearch});
        refreshModal=()=>workshopResearch.refresh();
        disposeModal=()=>workshopResearch.destroy();
        refreshModal();
    }
    function openCollection(type) {
        showModal(`${cleanType(type)} collection`);
        const catalog = departmentById[type].catalog;
        body.append(button("Compare new product art", openArtPreview, "art-preview-open"));
        const grid = el("div", "collection-grid");
        body.append(grid);
        const owned = new Set(simulation.discoveries), current = ui.selectedPlanet ? simulation.product(ui.selectedPlanet, type) : null;
        for (const product of catalog) {
            const known = owned.has(`${type}:${product.id}`), card = el("article", `collection-item ${known ? "known" : "unknown"}`), img = el("img");
            if (!isProductArtPending(product)) img.src = productArt(product);
            if (isProductArtPending(product)) img.style.visibility = 'hidden';
            img.alt = known ? product.name : "Undiscovered product silhouette";
            card.append(img, el("strong", "", known ? product.name : "???"), el("small", "", `Lv ${product.unlockLevel}`));
            if (product.id === current?.id) card.classList.add("current");
            grid.append(card);
        }
    }
    function openArtPreview() {
        showModal("Art preview");
        createArtPreview(body);
    }

    function download(data, name) {
        const exported = data?.game==='cosmic-corporation' ? sealCosmicSave(validateCosmicSave(data)) : data;
        const blob = new Blob([ typeof exported==='string' ? exported : JSON.stringify(exported, null, 2) ], {
            type: "application/json"
        }), url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
        setTimeout((() => URL.revokeObjectURL(url)), 1e3);
    }
    function openData() {
        showModal("Settings");
        const section = el("section", "settings-section");
        body.append(section);
        const performanceSelect=el('select');performanceSelect.id='performance-mode';
        for(const [id,mode] of Object.entries(PERFORMANCE_MODES))performanceSelect.add(new Option(`${mode.name} · ${mode.fps} FPS`,id));
        performanceSelect.value=settings.performance;
        const performanceLabel=el('label','','Rendering');performanceLabel.append(performanceSelect);section.append(performanceLabel);
        const mapView=el('select');mapView.id='map-view';mapView.setAttribute('aria-label','Planet view');
        mapView.add(new Option('System view','system'));mapView.add(new Option('All planets','all'));mapView.value=settings.mapView;
        const mapLabel=el('label','','Planet view');mapLabel.append(mapView);section.append(mapLabel);
        mapView.addEventListener('change',()=>{settings.mapView=mapView.value;ui.scene?.fit();refreshDestinations();savePrefs();});
        const intensity = el("select");
        for (const mode of [ "system", "reduced", "normal", "high" ]) intensity.add(new Option(mode==='system'?'Follow system':mode[0].toUpperCase() + mode.slice(1), mode));
        intensity.value = settings.intensity;
        const intensityLabel = el("label", "", "Effects intensity");
        intensityLabel.append(intensity);
        section.append(intensityLabel);
        const particles=el('select');particles.id='particle-intensity';
        for(const mode of ['off','reduced','normal','high'])particles.add(new Option(mode[0].toUpperCase()+mode.slice(1),mode));
        particles.value=settings.particles;
        const particleLabel=el('label','','Particles');particleLabel.append(particles);section.append(particleLabel);
        const shake=el('input');shake.type='checkbox';shake.id='screen-shake';shake.checked=settings.shake;
        const shakeLabel=el('label','','Screen shake');shakeLabel.append(shake);section.append(shakeLabel);
        const effectStatus=el('small','panel-note');effectStatus.id='effects-status';
        section.append(effectStatus);
        const testShake = button('Test camera shake', () => ui.scene?.previewShake());
        const updateEffectStatus=()=>{
            effectStatus.textContent=motionReduced(settings)
                ?'Motion effects are disabled. Select Normal or High to enable them.'
                :`Motion effects are on. Screen shake is ${settings.shake ? 'on' : 'off'}. Particles are ${settings.particles === 'off' ? 'off' : 'on'}.`;
            testShake.disabled = motionReduced(settings) || !settings.shake;
        };
        updateEffectStatus();
        const enableEffects=button('Enable effects',()=>{
            settings.intensity='normal';settings.particles='normal';settings.shake=true;shake.checked=true;
            intensity.value='normal';particles.value='normal';savePrefs();
        });section.append(enableEffects,testShake);
        const volume = el("input");
        volume.type = "range";
        volume.min = "0";
        volume.max = "1";
        volume.step = ".05";
        volume.value = String(settings.volume);
        const volumeLabel = el("label", "", "Sound volume");
        volumeLabel.append(volume);
        section.append(volumeLabel);
        const mute = button(settings.muted ? "Unmute" : "Mute", (() => {
            settings.muted = !settings.muted;
            mute.textContent = settings.muted ? "Unmute" : "Mute";
            savePrefs();
        }));
        section.append(mute);
        const savePrefs = () => {
            music.update();
            feel.preferencesChanged();
            updateEffectStatus();
            app.dataset.effects = motionReduced(settings)?'reduced':settings.intensity;
            try {
                localStorage.setItem("cosmic-presentation", JSON.stringify(settings));
            } catch {
                notify("Presentation preferences could not be saved.", true);
            }
        };
        performanceSelect.addEventListener('change',()=>{settings.performance=performanceSelect.value;ui.applyPerformance?.();savePrefs();});
        intensity.addEventListener("change", (() => {
            settings.intensity = intensity.value;
            savePrefs();
        }));
        particles.addEventListener('change',()=>{settings.particles=particles.value;savePrefs();});
        shake.addEventListener('change',()=>{settings.shake=shake.checked;savePrefs();});
        volume.addEventListener("input", (() => {
            settings.volume = Number(volume.value);
            savePrefs();
        }));
        const tutorialSection=el('section','tutorial-test-section');
        tutorialSection.append(el('h3','','Tutorial & progression testing'),el('p','panel-note',
            tester?.active?'Temporary test mode is active. Your normal save is protected. Return using the test toolbar.':'Replay unlocked feature explanations, or test milestones without changing your normal save.'));
        const tutorialActions=el('div','tutorial-test-actions');
        tutorialActions.append(button('Replay feature tutorial',()=>{closeModal();tutorial.replay();}));
        if(testControls&&!tester.active)tutorialActions.append(button('Start progression test',()=>testControls.start()));
        tutorialSection.append(tutorialActions);body.append(tutorialSection);
        if(tester?.active)return;
        const actions = el("div", "data-actions");
        actions.append(button('Boost inventory',openBoosts));
        actions.append(button("Product art preview", openArtPreview, "art-preview-open"));
        actions.append(button("Export corporation", (() => download(captureCosmicSave(simulation), "cosmic-corporation.json"))));
        try {
            const original = store.recoveryText?.();
            if (original) actions.append(button('Download original save',()=>download(original,'cosmic-corporation-before-update.json')));
        } catch {}
        const file = el("input");
        file.type = "file";
        file.accept = ".json,application/json";
        file.hidden = true;
        actions.append(button("Import save file", (() => file.click())), file);
        actions.append(button("Reset progress", showReset));
        body.append(actions);
        file.addEventListener("change", (async () => {
            try {
                const text = await file.files[0].text(), data = JSON.parse(text);
                validateCosmicSave(data);
                showImport(data);
            } catch (error) {
                notify(error.message, true);
            }
        }));
        let legacy;
        try {
            legacy = store.legacy();
        } catch {}
        if (legacy) {
            const old = el("section", "legacy-import");
            old.append(el("h3", "", "Previous IdleEmpire save"), el("p", "panel-note", "Your earlier factory save is untouched. Importing carries money and department progress into this new economy; old manual routes are archived, not recreated."), button("Download original backup", (() => download(legacy, "idle-empire-original.json"))), button("Preview progress import", (async () => {
                try {
                    const s = await migrateLegacy(legacy);
                    showImport(captureCosmicSave(s));
                } catch (error) {
                    notify(error.message, true);
                }
            })));
            body.append(old);
        }
    }
    function openBoosts() {
        showModal('Boosts');
        const active=el('p','panel-note');body.append(active);
        const list=el('section','settings-section');body.append(list);
        const rows=[];
        for(const definition of Object.values(BOOSTS)) {
            const row=el('article','upgrade-unit'),title=el('h3','',definition.name),info=el('p','panel-note',`${definition.rarity} · ${Math.floor(definition.duration/60)} minutes · ${definition.description}`);
            const count=el('p','panel-note'),target=el('select'),buy=button('',()=>{
                if(simulation.activateBoost(definition.id,definition.scope==='planet'?target.value:null))changed();
            },'buy-button');
            if(definition.scope==='planet') {
                target.setAttribute('aria-label',`${definition.name} target planet`);
                for(const p of planets.filter(p=>simulation.planets[p.id].owned))target.add(new Option(p.name,p.id));
                target.value=ui.selectedPlanet&&simulation.planets[ui.selectedPlanet].owned?ui.selectedPlanet:planets[0].id;
                target.addEventListener('change',()=>refreshModal());
            }
            row.append(title,info,count);if(definition.scope==='planet')row.append(target);row.append(buy);list.append(row);
            rows.push({definition,count,target,buy});
        }
        refreshModal=()=>{
            const running=simulation.boosts.active.filter(b=>b.endsAt>simulation.elapsed);
            active.textContent=running.length?`Active: ${running.map(b=>`${BOOSTS[b.type].name}${b.planetId?` on ${planetById[b.planetId].name}`:''} (${Math.ceil((b.endsAt-simulation.elapsed)/60)}m remaining)`).join(' · ')}`:'No boosts active. Normal production and shipping continue without them.';
            for(const {definition,count,target,buy} of rows) {
                const offer=simulation.boostOffer(definition.id,definition.scope==='planet'?target.value:null);
                count.textContent=`Saved: ${offer.count}${offer.reason?` · ${offer.reason}`:''}`;
                buy.textContent=offer.extending?'Extend duration':'Activate boost';buy.disabled=!offer.canBuy;
            }
        };
        refreshModal();
    }
    function showReset() {
        showModal("Reset all progress?");
        body.append(el("p", "panel-note", "This clears your money, worlds, upgrades, research, discoveries and permanent charters. Start again with $25 and Fresh Picks level 1 on Verdara. Sound and effects settings are kept."));
        const actions = el("div", "data-actions");
        actions.append(button("Cancel", openData));
        actions.append(button("Export backup", (() => download(captureCosmicSave(simulation), "cosmic-corporation-backup.json"))));
        actions.append(button("Confirm reset", (() => {
            try {
                onReset();
                resetFeedback();
                clearTimeout(revealTimer);
                revealAnimation?.cancel();
                get("discovery").hidden = true;
                selectPlanet("venus");
                closeModal();
                notify("Progress reset. Starting fresh with $25.");
            } catch (error) {
                notify(`Progress could not be reset: ${error.message}`, true);
            }
        }), "buy-button"));
        body.append(actions);
    }
    function showImport(data) {
        const valid = validateCosmicSave(data);
        showModal("Import save");
        body.append(el("p", "panel-note", `Replace this Cosmic Corporation with ${formatMoney(valid.state.money)}, ${Object.values(valid.state.planets).filter((p => p.owned)).length} established worlds and ${valid.state.discoveries.length} discovered products. Your previous IdleEmpire storage key remains untouched.`));
        body.append(button("Confirm import", (() => {
            try {
                onImport(valid);
                resetFeedback();
                selectPlanet("venus");
                closeModal();
                notify("Corporation imported.");
            } catch (error) {
                notify(error.message, true);
            }
        }), "buy-button"));
    }
    function processEvents(events) {
        const quest = events.filter(event => event.kind === 'quest').at(-1);
        const boostReward=events.filter(event=>event.kind==='boostReward').at(-1);
        const questNotice=quest?`${quest.title} completed. ${quest.reward.research ? `+${quest.reward.research} research points.` : `+${quest.reward.permanentIncome}% permanent income.`}`:'';
        const boostNotice=boostReward?`Boost saved: ${Object.keys(boostReward.rewards).map(id=>BOOSTS[id].name).join(', ')}. Settings → Boost inventory.`:'';
        if(questNotice||boostNotice)notify([questNotice,boostNotice].filter(Boolean).join(' '));
        const activated=events.filter(event=>event.kind==='boost').at(-1);
        if(activated)notify(`${BOOSTS[activated.type].name} activated${activated.planetId?` on ${planetById[activated.planetId].name}`:''}.`);
        ui.scene?.receive(events);
        const paid = events.filter((e => e.kind === "delivery")).reduce(((n, e) => n + e.value), 0);
        if (paid > 0) sounds.play("cash");
        if(events.some(e=>e.kind==='prestige'))resetFeedback();
        const feedback=events.filter(event=>unlocks.accept(event));
        const discoveries=feedback.filter(e=>e.kind==='product');
        const established=feedback.filter(e=>e.kind==='planet').at(-1);
        if(established)revealPlanet(established);
        else if(discoveries.length)reveal(discoveries.at(-1));
        else {
            const rediscovered=events.filter(event=>event.kind==='product'&&event.firstTime===false).at(-1);
            if(rediscovered)notify(`Rediscovered ${rediscovered.product.name} · ${profitFactor(rediscovered.discoveryReward.profitGain)} extra discovery profit restored.`);
        }
        const upgrades=new Map();
        for(const event of events)if((event.kind==='upgrade'||event.kind==='breakthrough')&&event.planetId===ui.selectedPlanet&&
            (['transport','engine'].includes(event.upgrade)||event.department===ui.selectedDepartment))upgrades.set(event.upgrade??event.kind,event);
        for(const kind of upgrades.keys()) {
            const card=panel.querySelector(`[data-upgrade="${kind}"]`);
            const now=performance.now();
            if(card&&(kind!=='value'||now-lastLevelFeedback>=100)) {
                feel.upgrade(card,kind);
                if(kind==='value')lastLevelFeedback=now;
            }
        }
        if (events.some((e => e.kind === "upgrade"))) sounds.play("upgrade");
        if (feedback.some((e => e.kind === "planet" || e.kind === "department"))) {
            sounds.play("department");
            if (ui.selectedPlanet) renderPanel();
            const opened = feedback.filter(event => event.kind === 'department').at(-1);
            if (opened) notify(`${cleanType(opened.department)} opened! Department value \u00d7${departmentById[opened.department].saleMultiplier}.`);
        }
        if (events.some((e => e.kind === "departure"))) sounds.play("cargo");
        const milestone = events.find((e => e.kind === "milestone" || e.kind === "prestige"));
        if (milestone) {
            sounds.play("milestone");
            notify(milestone.kind === "prestige" ? "A new galaxy. The next chapter starts now." : "CURVATURE PROPULSION online. Asterion Reach is now accessible.");
        } else if (events.some((e => e.kind === "research"))) sounds.play("upgrade");
        const demand=events.find(e=>e.kind==='planetDemand');
        if(demand){notify(`${planetById[demand.planetId].name} supply complete: +${Math.round(demand.strength*100)}% ${demand.bonus}.`);sounds.play('upgrade');}
        if(events.some(e=>['fleetPurchase','fleetRefit'].includes(e.kind)))sounds.play('upgrade');
        if(events.some(e=>e.kind==='craftingUnlocked'))notify('Inventory & crafting unlocked!');
    }
    function reveal(event) {
        const notice = get("discovery");
        notice.replaceChildren();
        notice.hidden = false;
        notice.style.setProperty("--accent", planetById[event.planetId].accent);
        const image = el("img");
        if(!isProductArtPending(event.product))image.src = productArt(event.product);
        image.style.visibility=isProductArtPending(event.product)?'hidden':'visible';
        image.alt = event.product.name;
        const copy = el("div");
        const reward=event.discoveryReward;
        copy.append(el("small", "eyebrow", `NEW PRODUCT UNLOCKED / ${cleanType(event.department)}`), el("strong", "", event.product.name),
            el('b','discovery-profit-gain',`${profitFactor(reward.profitGain)} EXTRA DISCOVERY PROFIT`),
            el('span','discovery-sale-change',`${unitMoney(reward.before.price)} → ${unitMoney(reward.after.price)} per sale`),
            el('small','discovery-revenue-change',`Same throughput estimate: ${moneyRate(reward.beforeRevenue)} → ${moneyRate(reward.afterRevenue)}`));
        notice.append(image, copy);
        revealAnimation?.cancel();
        clearTimeout(revealTimer);
        revealAnimation = feel.animate(notice, 'announcement', [ {
            opacity: 0,
            transform: "translateY(6px) scale(.97)"
        }, {
            opacity: .7,
            transform: "scale(.94)",
            offset: .22
        }, {
            opacity: 1,
            transform: "scale(1.025)",
            offset: .65
        }, {
            opacity: 1,
            transform: "none"
        } ], {
            duration: FEEL.product.reveal,
            easing: "cubic-bezier(.2,.8,.2,1)"
        });
        const selected=ui.selectedPlanet===event.planetId&&ui.selectedDepartment===event.department;
        feel.product(notice,selected?panel.querySelector('.product-hero'):null,
            selected?panel.querySelector('.discovery-progress'):null,
            selected?panel.querySelector('.planet-title'):null,planetById[event.planetId].accent);
        revealTimer=setTimeout(()=>notice.hidden=true,FEEL.product.announcement);
        sounds.play("unlock");
    }
    function revealPlanet(event) {
        const config=planetById[event.planetId],notice=get('discovery');
        revealAnimation?.cancel();clearTimeout(revealTimer);
        notice.replaceChildren();notice.hidden=false;notice.style.setProperty('--accent',config.accent);
        const image=el('img');image.src=planetPortrait(config);image.alt=config.name;
        const copy=el('div');
        copy.append(el('small','eyebrow','NEW PLANET ESTABLISHED'),el('strong','',config.name),el('span','',`World value \u00d7${config.factor}. Automatic exports to Earth are online.`));
        notice.append(image,copy);
        revealAnimation=feel.animate(notice,'announcement',[{opacity:0,transform:'translateY(8px) scale(.94)'},{opacity:1,transform:'none'}],{duration:FEEL.planet.reveal,easing:'cubic-bezier(.2,.8,.2,1)'});
        feel.product(notice,null,null,null,config.accent);
        feel.burst(image,config.accent,22);
        revealTimer=setTimeout(()=>notice.hidden=true,FEEL.planet.announcement);
    }
    function resetFeedback() {
        lastGoal=null;unlocks.reset(simulation);ui.scene?.resetFeedback();
        clearTimeout(revealTimer);revealAnimation?.cancel();get('discovery').hidden=true;
        feel.clear();
    }
    function update(force=true) {
        if(!force&&lastUIPeriod===simulation.elapsed)return;
        lastUIPeriod=simulation.elapsed;
        refreshDestinations();
        ui.attention = purchaseAlerts(simulation);
        feel.number(get('income'),[simulation.deliveredRate()],([rate])=>hudRate(rate));
        get('income').title='Actual corporate revenue delivered to Earth, averaged over the last 60 seconds.';
        const nextResearch = simulation.workshop.researchOffers()
            .filter(offer=>offer.available).sort((a,b)=>a.cost-b.cost)[0];
        const researchButton = get("research-open");
        researchButton.hidden = false;
        markAffordable(researchButton, ui.attention.research);
        researchButton.style.setProperty("--funded", `${nextResearch ? Math.min(100, simulation.money / nextResearch.cost * 100) : 100}%`);
        researchButton.title = nextResearch ? `Next research: ${nextResearch.name} / ${formatMoney(nextResearch.cost)}${nextResearch.requirements?.some(i=>i.missing)?' / Materials needed':''}` : "All currently available research completed";
        feel.balance(get("cash"),simulation.money,hudMoney);
        get('cash').title=`Corporate funds: $${simulation.money.toLocaleString('en-US',{maximumFractionDigits:2})}`;
        const goal=goalProgress(simulation);
        get('goal-label').textContent=goal.text;
        get('goal-detail').textContent=goal.detail??'Click to open the next action.';
        get('goal-percent').textContent=goal.ready?'GO':`${Math.floor(goal.fraction*100)}%`;
        get('next-goal').title=goal.detail??goal.text;
        get('next-goal').setAttribute('aria-label',`${goal.text}. ${goal.detail??''}. Open task.`);
        get('goal-fill').style.width=`${goal.fraction*100}%`;
        get('goal-track').setAttribute('aria-valuenow',String(Math.round(goal.fraction*100)));
        if(lastGoal?.key===goal.key&&goal.fraction>lastGoal.fraction+1e-8) {
            feel.burst(get('goal-track'),'#8dffd4',3,goal.fraction);
            feel.animate(get('goal-track'),'progress',[{filter:'brightness(1.5)'},{filter:'brightness(1)'}],{duration:240});
        }
        if(lastGoal?.key!==goal.key&&lastGoal&&shortGoalComplete(simulation,lastGoal)){
            notify(goalCompletionText(lastGoal));
            feel.burst(get('goal-track'),'#8dffd4',lastGoal.milestone?8:4,1);
            feel.animate(get('next-goal'),'complete',[{filter:'brightness(1.3)'},{filter:'brightness(1)'}],{duration:450});
        }
        lastGoal=goal;
        refreshPanel();
        productionFrame();
        if (!modal.hidden) refreshModal();
        testControls?.refresh();tutorial.update();
    }
    get("next-goal").addEventListener("click", (() => {
        const goal = simulation.nextGoal();
        if(goal.screen==='fleet'){openFleet(null,{tab:goal.fleetTab,shipId:goal.shipId,route:goal.route});return;}
        if(goal.screen==='research'){openResearch(goal.research);highlightTask('.workshop-tree-inspector');return;}
        if(goal.screen==='inventory'){openCrafting('inventory',goal.planetId,{focusMaterial:goal.materialId});highlightTask(`[data-inventory-product="${goal.materialId}"]`);return;}
        if(goal.screen==='queue'){openCrafting('manufacturing',goal.planetId,{craftPage:'queue'});highlightTask(`[data-craft-job="${goal.queuedJobId}"]`);return;}
        if(goal.screen==='craft'){
            const recipe=GOAL_RECIPES[goal.recipeId],held=simulation.crafting.inventory[goal.recipeId]?.quantity??0;
            openCrafting('manufacturing',goal.planetId,{focusRecipe:goal.recipeId,suggestedBatches:Math.ceil((goal.total-held)/recipe.output)});
            highlightTask(`[data-recipe="${goal.recipeId}"]`);return;
        }
        if(goal.screen==='production'){selectPlanet(goal.planetId);openProductionPicker(goal.planetId);highlightTask(`[data-production-product="${goal.materialId}"]`);return;}
        if (goal.kind === 'fleet') {openFleet();return;}
        if (goal.kind === 'research') { openResearch(); return; }
        selectPlanet(goal.planetId);
        if (goal.department) {
            ui.selectedDepartment = goal.department;
            renderPanel();
        }
        if(goal.upgrade)highlightTask(`[data-upgrade="${goal.upgrade}"]`,panel);
    }));
    function highlightTask(selector,root=body){
        requestAnimationFrame(()=>{for(const previous of root.querySelectorAll('.task-target'))previous.classList.remove('task-target');const target=root.querySelector(selector);if(target){target.classList.add('task-target');target.scrollIntoView?.({block:'nearest',inline:'nearest'});}});
    }
    get("next-goal").setAttribute("role", "button");
    get("next-goal").tabIndex = 0;
    get("next-goal").addEventListener("keydown", (e => {
        if (e.key === "Enter" || e.key === " ") get("next-goal").click();
    }));
    get("fleet-open").addEventListener("click",()=>openFleet());
    get("research-open").addEventListener("click", openResearch);
    get("inventory-open").addEventListener("click", ()=>openCrafting('inventory'));
    get("craft-open").addEventListener("click", ()=>openCrafting('manufacturing'));
    get("data-open").addEventListener("click", openData);
    function destroy() {
        tutorial.destroy();testControls?.destroy();
        disposeModal();
        stopHolds();
        clearTimeout(noticeTimer);
        clearTimeout(revealTimer);
        feel.destroy();
        revealAnimation?.cancel();
        sounds.destroy();
        music.destroy();
        document.removeEventListener("pointerdown", unlockAudio, {
            capture: true
        });
        document.removeEventListener("keydown", unlockAudio, {
            capture: true
        });
        document.removeEventListener("keydown", key);
    }
    renderPanel();
    update();
    return ui;
}
