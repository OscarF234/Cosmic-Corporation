import {materialBandsForPlanet} from './planetMaterialCosts.js';
import {materialIcon} from './materialArt.js';
import {createProductionPicker} from './productionPicker.js';
import {createCraftingUI} from './craftingUI.js';
import {createCraftingResearchUI} from './craftingResearchUI.js';
import {CRAFTING as CRAFTING} from './craftingConfig.js';
import { planets, planetById, departmentById, research, galaxyThemes } from "./data.js";

import { productArt, productArtLabel, isProductArtPending } from "./productArt.js";

import { createArtPreview } from "./artPreview.js";

import { planetPortrait } from "./planetArt.js";

import { GameSounds, defaultFeelSettings } from "../game/ui/gameFeel.js";

import { formatNumber } from "../game/ui/formatNumber.js";
import {economyMoney as formatMoney,economyRate,profitFactor} from './economyFormat.js';

import { holdToRepeat } from "../game/ui/holdToRepeat.js";

import { captureCosmicSave, validateCosmicSave, migrateLegacy } from "./save.js";
import {FEEL, motionReduced, feelPreferences, UnlockTracker} from "./feelTuning.js";
import {UIFeel} from "./uiFeel.js";
import {ProductionMeter} from "./productionMeter.js";
import {goalProgress} from "./goalProgress.js";
import {mapPlanetRevealed} from "./mapProgression.js";
import {purchaseAlerts, markAffordable} from "./purchaseAlerts.js";
import {BackgroundMusic} from "./backgroundMusic.js";
import {PACKAGING,packagingMax} from './packaging.js';
import {BOOSTS} from './boosts.js';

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

export function createCosmicUI(simulation, store, {save: save, onImport: onImport, onReset: onReset} = {}) {
    const app = document.getElementById("app");
    app.className = "cosmic-app";
    app.innerHTML = `\n    <main class="space-stage"><div id="space-container" role="img" aria-label="Planetary corporation. Select a planet to manage departments. Drag to pan and scroll to zoom."></div><div class="compact-hud"><div class="hud-readouts"><div class="balance" title="Corporate funds"><strong id="cash" aria-label="Corporate funds">$25</strong></div><div class="income" title="Actual delivered income per second"><strong id="income" aria-label="Delivered income">$0/s</strong></div></div><div id="next-goal" class="goal-hud"><div class="goal-copy"><span id="goal-label"></span><span id="goal-percent"></span></div><div id="goal-track" class="goal-track" role="progressbar" aria-label="Current goal progress" aria-valuemin="0" aria-valuemax="100"><i id="goal-fill"></i></div></div><nav class="hud-actions"><button id="data-open">Settings</button><button id="research-open">Research</button><button id="inventory-open">Inventory</button><button id="craft-open">Craft</button></nav></div></main>\n    <aside id="planet-panel" class="planet-panel" aria-label="Planet management"></aside>\n    <div id="notice" class="game-notice" role="status" aria-live="polite" hidden></div><div id="discovery" class="discovery" role="status" aria-live="polite" hidden></div>\n    <div id="modal" class="modal-backdrop" hidden><section class="modal-window" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><div><small>CORPORATE COMMAND</small><h2 id="modal-title"></h2></div><button id="modal-close" aria-label="Close panel">×</button></header><div id="modal-body"></div></section></div>`;
    const get = id => document.getElementById(id), panel = get("planet-panel"), modal = get("modal"), body = get("modal-body");
    const settings = defaultFeelSettings(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
    settings.intensity='system';
    Object.assign(settings,feelPreferences({},motionReduced(settings)));
    try {
        const old = JSON.parse(localStorage.getItem("cosmic-presentation"));
        if (old) {
            if ([ "system", "reduced", "normal", "high" ].includes(old.intensity)) settings.intensity = old.intensity;
            Object.assign(settings,feelPreferences(old,motionReduced(settings)));
            if (Number.isFinite(old.volume)) settings.volume = Math.max(0, Math.min(1, old.volume));
            settings.muted = old.muted === true;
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
        },
        selectPlanet: selectPlanet,
        update: update,
        updateProduction: () => productionFrame(),
        processEvents: processEvents,
        notify: notify,
        destroy: destroy
    };
    let lastGoal = null;
    let holds = [], productionFrame = () => {}, refreshPanel = () => {}, refreshModal = () => {}, noticeTimer, revealTimer, modalFocus, revealAnimation, disposeModal = () => {};
    let lastLevelFeedback=-Infinity;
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
            notify("Develop the preceding planets to reveal this destination.");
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
        if(kind==='value')card.append(el('small','upgrade-hint','Click for one level · Hold to upgrade faster'));
        const materialLine=el('div','upgrade-materials'), inspect=button('Materials & next band',()=>openCrafting('manufacturing'),'materials-inspect');let costSignature='';
        if(kind==='value'){materialLine.append(inspect);card.append(materialLine);}
        card.append(buy);
        parent.append(card);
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
                improvement.replaceChildren();
                const row=(label,before,after,format)=>{const line=el('div','shipping-benefit');line.append(el('small','',label),el('span','',offer.max?format(before):`${format(before)} → ${format(after)}`));improvement.append(line);};
                row('Production / min',offer.before.rate*60,offer.after.rate*60,quantity);
                row('Cargo ships',offer.before.ships,offer.after.ships,String);
                row('Units / ship',offer.before.capacity,offer.after.capacity,quantity);
                row('Travel / leg',offer.before.seconds,offer.after.seconds,tripTime);
            } else {
                feel.number(improvement,[simulation.workshop.primaryProduct(ui.selectedPlanet,offer.level).product.price,simulation.workshop.primaryProduct(ui.selectedPlanet,offer.nextLevel).product.price],values=>`${unitMoney(values[0])} → ${unitMoney(values[1])} / unit`);
            }
            const caption=offer.max?'MAXED':`${kind==='packaging'?'UPGRADE':'LEVEL UP'} \u00b7 ${formatMoney(offer.cost)}`;
            const costs=kind==='value'?(offer.requirements??[]):[],signature=JSON.stringify([caption,costs.map(i=>[i.id,i.quantity])]);
            if(signature!==costSignature){
                costSignature=signature;buy.textContent=caption;
                if(costs.length){const badges=el('span','buy-materials');for(const need of costs){const badge=el('span','buy-material-cost');badge.dataset.material=need.id;badge.append(materialIcon(need.id),el('span','',`\u00d7${quantity(need.quantity)}`));badges.append(badge);}buy.append(badges);}
            }
            buy.classList.toggle('has-materials',costs.length>0);
            buy.setAttribute('aria-label',`${caption}${costs.length?'. Requires '+costs.map(i=>`${i.quantity} ${i.name}; ${quantity(i.held)} held`).join(', '):''}`);
            buy.title=kind==='value'?'Click for one level. Hold to purchase faster; stops when released or funds run out.':'Buy one Packaging & Shipping milestone.';
            if(kind==='value'){
                const bands=materialBandsForPlanet(ui.selectedPlanet),relevant=bands.length>0&&offer.level>=bands[0].from-51&&offer.level<=bands.at(-1).to;
                materialLine.hidden=!relevant;
                if(relevant){
                    inspect.title=offer.level<CRAFTING.unlockLevel?`Materials begin after Level ${CRAFTING.unlockLevel}`:'Inspect current and upcoming requirements';
                    if(offer.reason)buy.title=offer.reason;
                    else if(costs.length)buy.title=costs.map(i=>`${i.name}: ${quantity(i.held)} held / ${quantity(i.quantity)} required`).join(', ');
                }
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
            const preview = el("div", "locked-departments");
            for (const type of config.departments) {
                const d = departmentById[type], row = el("div"), img = el("img");
                if (!isProductArtPending(d.catalog[0])) img.src = productArt(d.catalog[0]);
                if (isProductArtPending(d.catalog[0])) img.style.visibility = 'hidden';
                img.alt = d.catalog[0].name;
                row.append(img, el("span", "", d.name));
                preview.append(row);
            }
            panel.append(preview);
            panel.append(el("p", "panel-note", `World value \u00d7${config.factor}. One specialized industry. Round-trip exports to Earth.`));
            const unlock = button("", (() => {
                if (simulation.buyPlanet(id)) {
                    changed();
                    renderPanel();
                }
            }), "buy-button planet-unlock");
            panel.append(unlock);
            refreshPanel = () => {
                const offer = simulation.planetOffer(id);
                unlock.textContent = offer.requirement ? `Next: ${offer.requirement}` : `Establish ${config.name} / ${formatMoney(offer.cost)}`;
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
        const type = ui.selectedDepartment, d = planet.departments[type];
        const controls = el("div", "department-controls");
        panel.append(controls);
        if (!d.owned) {
            const img = el("img", "locked-product-preview");
            img.src = productArt(departmentById[type].catalog[0]);
            img.alt = departmentById[type].catalog[0].name;
            controls.append(img);
            controls.append(el('p', 'panel-note', `Department value \u00d7${departmentById[type].saleMultiplier}. Later discoveries earn even stronger product bonuses.`));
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
            const productSection = el('section', 'dock-product'), upgradeSection = el('section', 'dock-upgrades');
            controls.append(productSection, upgradeSection);
            const hero = el("article", "product-hero"), productImage = el("img"), details = el("div", "product-copy"), productName = el("h3"), value = el("strong", "product-value"), description = el("p"), artTag = el("small", "art-source");
            productImage.className='production-product-icon';productImage.tabIndex=0;productImage.setAttribute('role','button');
            productImage.addEventListener('click',()=>openProductionPicker(id));
            productImage.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();openProductionPicker(id);}});
            hero.append(productImage, details);
            details.append(productName, value, description);
            productSection.append(hero);
            details.append(artTag);
            const production=el('div','production-meter'),productionInfo=el('div','production-meter-info');
            const productionRate=el('span'),productionTrack=el('div','production-track'),productionFill=el('i');
            productionInfo.append(el('small','','Production'),productionRate);
            productionTrack.append(productionFill);production.append(productionInfo,productionTrack);details.append(production);
            productionTrack.setAttribute('role','progressbar');productionTrack.setAttribute('aria-label','Next manufactured unit');
            productionTrack.setAttribute('aria-valuemin','0');productionTrack.setAttribute('aria-valuemax','100');
            let displayedShare=100;
            const meter=new ProductionMeter();
            productionFrame=()=>{
                const rate=simulation.rate(id,type),units=simulation.productionUnits?.get(`${id}:${type}`)??0;
                const sample=meter.sample(units,simulation.elapsed,simulation.fraction,rate);
                productionFill.style.transform=`scaleX(${sample.progress})`;
                productionTrack.setAttribute('aria-valuenow',String(Math.round(sample.progress*100)));
                productionRate.textContent=`${formatNumber(rate*displayedShare/100*60)} / min${displayedShare<100?` (${quantity(displayedShare)}%)`:``}`;
                if(sample.completed>0) {
                    feel.animate(productionTrack,'production',[{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:260});
                    feel.burst(productionTrack,config.accent,4);
                }
            };
            const progress = el("div", "discovery-progress"), track = el("div", "progress-track"), fill = el("i"), level = el("strong",'product-level'), next = button("Collection ›", (() => openCollection(type)), "text-button");
            const discoveryHeading=el('div','discovery-heading'),reward=el('strong','discovery-reward');
            const rail=el('div','discovery-rail'),preview=el('div','next-product-preview'),silhouette=el('img','next-product-silhouette');
            const progressPercent=el('span','discovery-percent');
            const previewNote=el('span','next-product-pending','Art pending');
            preview.append(silhouette,previewNote);rail.append(track,progressPercent,preview);
            discoveryHeading.append(level,next);
            track.append(fill);
            progress.append(discoveryHeading,reward,rail);
            details.append(progress);
            const upgrades = el("div", "upgrade-pair");
            upgradeSection.append(upgrades);
            const valueRefresh = attachUpgrade(upgrades, "value", "Product Level");
            const shippingRefresh=attachUpgrade(upgrades,'packaging','Packaging & Shipping');

            let lastProduct = "",lastNextProduct='';
            refreshPanel = () => {
                updateSummary();
                const primary=simulation.workshop.primaryProduct(id),product=primary.product,p=simulation.progress(id,type);displayedShare=primary.share;
                productImage.title=`Change production / ${quantity(primary.share)}% ${product.name}`;productImage.setAttribute('aria-label',`Change production. ${product.name}, ${quantity(primary.share)}% allocated`);
                if (lastProduct !== product.id) {
                    lastProduct = product.id;
                    if (!isProductArtPending(product)) productImage.src = productArt(product);
                    productImage.style.visibility = isProductArtPending(product) ? 'hidden' : 'visible';
                    productImage.alt = product.name;
                    productName.textContent = product.name;
                    description.textContent = product.description;
                    artTag.textContent = isProductArtPending(product) ? 'ILLUSTRATION PENDING' : productArtLabel(product);
                    artTag.dataset.pending=String(isProductArtPending(product));
                }
                value.textContent = `${unitMoney(product.price)} / unit`;
                value.title=`Sell value includes ${profitFactor(product.discoveryProfitMultiplier)} extra discovery profit, separate from regular product value and ${profitFactor(product.milestoneMultiplier)} level milestones.`;
                level.textContent = p.next ? `LEVEL ${d.value} / ${p.next.unlockLevel}` : `LEVEL ${d.value} · COLLECTION COMPLETE`;
                const nextReward=p.next?simulation.discoveryReward(id,type,p.next.unlockLevel):null;
                reward.textContent=nextReward?`NEXT PRODUCT — ${profitFactor(nextReward.profitGain)} EXTRA PROFIT`:'ALL 50 PRODUCTS DISCOVERED';
                reward.title=nextReward?`${p.next.name}: an additional ${profitFactor(nextReward.profitGain)} multiplier, stacked separately from regular value growth and level milestones.`:'';
                preview.hidden=!p.next;rail.dataset.complete=String(!p.next);
                if(p.next?.id!==lastNextProduct) {
                    lastNextProduct=p.next?.id;
                    const pending=!p.next||isProductArtPending(p.next);
                    silhouette.hidden=pending;previewNote.hidden=!pending;
                    if(!pending)silhouette.src=productArt(p.next);
                    silhouette.alt='Next product silhouette';
                    preview.title=pending?'Next product illustration pending':`Next discovery at level ${p.next.unlockLevel}`;
                }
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
            };
        }
        function updateSummary() {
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
        craftingActions.append(button('Inventory',()=>openCrafting('inventory')),button('Exports',()=>openCrafting('exports')),button('Manufacturing',()=>openCrafting('manufacturing')));
        panel.append(craftingActions);
        for (const config of planets) {
            const b = button(`${config.name}  ›`, (() => selectPlanet(config.id)), "headquarters-planet");
            panel.append(b);
        }
        const prestige = button("Galaxy charter / Prestige ›", openPrestige, "buy-button");
        panel.append(prestige);
        refreshPanel = () => {
            stats.replaceChildren(stat("DELIVERED INCOME", moneyRate(simulation.deliveredRate())), stat("WORLDS", `${Object.values(simulation.planets).filter((p => p.owned)).length}/${planets.length}`), stat("PERMANENT CHARTERS", String(simulation.charters)), stat("ALL-TIME DELIVERED", formatMoney(simulation.stats.earned)));
        };
        refreshPanel();
    }
    function openProductionPicker(planetId) {
        showModal(`${planetById[planetId].name} / Production product`);body.scrollTop=0;
        const picker=createProductionPicker(body,simulation,{planetId,onSelect:()=>{closeModal();changed();},onAllocations:()=>openCrafting('exports',planetId)});
        refreshModal=picker.refresh;disposeModal=picker.destroy;
    }
    function openCrafting(tab='manufacturing',planetId=ui.selectedPlanet??CRAFTING.planet) {
        showModal('Earth HQ / Materials & crafting');body.scrollTop=0;
        const view=createCraftingUI(body,simulation,{tab,planetId,onChange:changed,onResearch:openResearch});
        refreshModal=view.refresh;disposeModal=view.destroy;
    }
    function showModal(title) {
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
    }
    get("modal-close").addEventListener("click", closeModal);
    modal.addEventListener("click", (event => {
        if (event.target === modal) closeModal();
    }));
    const key = event => {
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
    function openResearch() {
        showModal("Research");
        const workshopResearch=createCraftingResearchUI(body,simulation,{onPurchase:changed,feedback:card=>feel.upgrade(card,'research')});
        const corporate=el('details','corporate-research');corporate.open=!simulation.crafting.unlocked;
        corporate.append(el('summary','','Corporate & Space Technologies'));body.append(corporate);
        const researchNote = el("p", "panel-note");
        corporate.append(researchNote);
        const list = el('ol', 'research-list');
        corporate.append(list);
        const cards = new Map;
        for (const [index, tech] of research.entries()) {
                const card = el("li", "research-node research-row"), title = el("h4");
                card.dataset.research = tech.id;
                const copy = el('div', 'research-copy'), actions = el('div', 'research-actions');
                title.append(el("span", "research-symbol", symbol(tech.icon)), el('span', '', tech.name));
                const requirement = el("small", "research-requirement"), buy = button("", (() => {
                    if (simulation.buyResearch(tech.id)) {
                        feel.upgrade(card,'research');
                        changed();
                    }
                }), "research-buy");
                copy.append(title, el("p", "", tech.description));
                actions.append(requirement, buy);
                card.append(el('span', 'research-step', String(index + 1)), copy, actions);
                list.append(card);
                cards.set(tech.id, {
                    card: card,
                    buy: buy,
                    requirement: requirement
                });
        }
        refreshModal = () => {
            workshopResearch.refresh();
            researchNote.textContent = `Buy research in order. Every earlier upgrade must be completed before the next. ${simulation.researchPoints} quest research points available; points automatically discount purchases. Research and unspent points stay permanent across galaxy prestige.`;
            for (const tech of research) {
                const offer = simulation.researchOffer(tech.id), v = cards.get(tech.id);
                v.card.className = `research-node research-row ${offer.done ? "researched" : offer.available ? "available" : "locked"}`;
                v.requirement.textContent = offer.requirement;
                v.buy.textContent = offer.done ? "✓ RESEARCHED" : `Research / ${formatMoney(offer.cost)}`;
                v.buy.disabled = !offer.canBuy;
                markAffordable(v.buy, offer.canBuy);
            }
        };
        refreshModal();
    }
    function openCollection(type) {
        showModal(`${cleanType(type)} / Product collection`);
        const catalog = departmentById[type].catalog;
        const note = el("p", "panel-note", "Discoveries are retained across galaxy prestige. Six products have a new semi-flat art pilot; other artwork is retained pending review.");
        body.append(note);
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
        showModal("Product art / Semi-flat reference set");
        createArtPreview(body);
    }
    function openPrestige() {
        showModal("Galaxy charter");
        const theme = galaxyThemes[(simulation.galaxy + 1) % galaxyThemes.length];
        body.append(el("h3", "", `Next environment: ${theme.name}`), el("p", "panel-note", "Optional galaxy prestige. CURVATURE PROPULSION itself never requires a reset."));
        const columns = el("div", "prestige-columns"), lost = el("section"), kept = el("section");
        lost.append(el("h3", "", "RESETS"), el("p", "", "Planet ownership, department levels, transport levels, waiting goods, cargo in transit and current cash. Restart with $25 and Verdara / Fresh Picks."));
        kept.append(el("h3", "", "RETAINS"), el("p", "", "Every researched technology, lifetime product discoveries, completed quests, research points, permanent income bonuses, lifetime statistics, sound/effect preferences and permanent charters."));
        columns.append(lost, kept);
        body.append(columns);
        const reward = el("p", "prestige-reward"), requirement = el("p", "panel-note"), confirm = button("Confirm galaxy prestige", (() => {
            if (simulation.prestige()) {
                selectPlanet("venus");
                changed();
                closeModal();
            }
        }), "buy-button");
        body.append(reward, requirement, confirm);
        refreshModal = () => {
            const offer = simulation.prestigeOffer();
            reward.textContent = `+${offer.reward} permanent charters / product-value bonus becomes ×${offer.bonus.toFixed(2)}`;
            requirement.textContent = offer.requirement;
            confirm.disabled = !offer.ready;
        };
        refreshModal();
    }
    function download(data, name) {
        const blob = new Blob([ JSON.stringify(data, null, 2) ], {
            type: "application/json"
        }), url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
        setTimeout((() => URL.revokeObjectURL(url)), 1e3);
    }
    function openData() {
        showModal("Data, sound & effects");
        const section = el("section", "settings-section");
        body.append(section);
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
        section.append(mute, el("small", "panel-note", "Volume and mute control background music and sound effects."));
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
        const actions = el("div", "data-actions");
        actions.append(button('Boost inventory',openBoosts));
        actions.append(button("Product art preview", openArtPreview, "art-preview-open"));
        actions.append(button("Export corporation", (() => download(captureCosmicSave(simulation), "cosmic-corporation.json"))));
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
        body.append(button("Galaxy charter / Prestige ›", openPrestige));
    }
    function openBoosts() {
        showModal('Saved boosts');
        body.append(el('p','panel-note','Boosts are optional and earned through quests, major product milestones, expansion and prestige. Saved boosts do not expire.'));
        body.append(el('p','panel-note','Temporary profit bonuses add, including manufacturing and delivery bonuses. Other families add bonuses to the same effect. Within one family, the strongest effect applies. Reusing a boost extends its duration. Active boosts expire offline and end on prestige.'));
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
        showModal("Review save import");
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
        if(events.some(e=>e.kind==='craftingUnlocked'))notify('Inventory & crafting unlocked! Click the product illustration to change production, or open Earth Exports to split production and reserve Apples. Cargo brings materials to inventory; Manufacturing prepares later upgrades.');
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
    function update() {
        ui.attention = purchaseAlerts(simulation);
        feel.number(get('income'),[simulation.deliveredRate()],([rate])=>moneyRate(rate));
        get('income').title='Actual corporate revenue delivered to Earth, averaged over the last 60 seconds.';
        const nextResearch = [...research.map(r=>simulation.researchOffer(r.id)),...simulation.workshop.researchOffers()]
            .filter(offer=>offer.available).sort((a,b)=>a.cost-b.cost)[0];
        const researchButton = get("research-open");
        researchButton.hidden = false;
        markAffordable(researchButton, ui.attention.research);
        researchButton.style.setProperty("--funded", `${nextResearch ? Math.min(100, simulation.money / nextResearch.cost * 100) : 100}%`);
        researchButton.title = nextResearch ? `Next research: ${nextResearch.name} / ${formatMoney(nextResearch.cost)}${nextResearch.requirements?.some(i=>i.missing)?' / Materials needed':''}` : "All currently available research completed";
        feel.balance(get("cash"),simulation.money,formatMoney);
        get('cash').title=`Corporate funds: $${simulation.money.toLocaleString('en-US',{maximumFractionDigits:2})}`;
        const goal=goalProgress(simulation);
        get('goal-label').textContent=goal.text;
        get('goal-percent').textContent=`${Math.floor(goal.fraction*100)}%`;
        get('goal-fill').style.width=`${goal.fraction*100}%`;
        get('goal-track').setAttribute('aria-valuenow',String(Math.round(goal.fraction*100)));
        if(lastGoal?.key===goal.key&&goal.fraction>lastGoal.fraction+1e-8) {
            feel.burst(get('goal-track'),'#8dffd4',3,goal.fraction);
            feel.animate(get('goal-track'),'progress',[{filter:'brightness(1.5)'},{filter:'brightness(1)'}],{duration:240});
        }
        lastGoal=goal;
        refreshPanel();
        productionFrame();
        if (!modal.hidden) refreshModal();
    }
    get("next-goal").addEventListener("click", (() => {
        const goal = simulation.nextGoal();
        if (goal.kind === 'prestige') { openPrestige(); return; }
        if (goal.kind === 'research') { openResearch(); return; }
        selectPlanet(goal.planetId);
        if (goal.department) {
            ui.selectedDepartment = goal.department;
            renderPanel();
        }
    }));
    get("next-goal").setAttribute("role", "button");
    get("next-goal").tabIndex = 0;
    get("next-goal").addEventListener("keydown", (e => {
        if (e.key === "Enter" || e.key === " ") get("next-goal").click();
    }));
    get("research-open").addEventListener("click", openResearch);
    get("inventory-open").addEventListener("click", ()=>openCrafting('inventory'));
    get("craft-open").addEventListener("click", ()=>openCrafting('manufacturing'));
    get("data-open").addEventListener("click", openData);
    function destroy() {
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
