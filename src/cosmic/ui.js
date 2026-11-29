import { planets, planetById, departmentById, research, galaxyThemes } from "./data.js";

import { productArt, productArtLabel } from "./productArt.js";

import { createArtPreview } from "./artPreview.js";

import { planetPortrait } from "./planetArt.js";

import { GameSounds, defaultFeelSettings } from "../game/ui/gameFeel.js";

import { formatMoney, formatNumber } from "../game/ui/formatNumber.js";

import { holdToRepeat } from "../game/ui/holdToRepeat.js";

import { captureCosmicSave, validateCosmicSave, migrateLegacy } from "./save.js";
import {FEEL, motionReduced, feelPreferences, UnlockTracker} from "./feelTuning.js";
import {UIFeel} from "./uiFeel.js";
import {ProductionMeter} from "./productionMeter.js";
import {goalProgress} from "./goalProgress.js";
import {mapPlanetRevealed} from "./mapProgression.js";
import {purchaseAlerts, markAffordable} from "./purchaseAlerts.js";
import {BackgroundMusic} from "./backgroundMusic.js";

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

const moneyRate = value => `${value < 1e3 ? `$${value.toFixed(1)}` : formatMoney(value)}/s`;
const tripTime = seconds => `${seconds.toFixed(seconds < 1 ? 2 : 1)}s`;
const unitMoney = value => value < 100 ? `$${value.toFixed(2)}` : formatMoney(value);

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
    app.innerHTML = `\n    <main class="space-stage"><div id="space-container" role="img" aria-label="Planetary corporation. Select a planet to manage departments. Drag to pan and scroll to zoom."></div><div class="compact-hud"><div class="hud-readouts"><div class="balance" title="Corporate funds"><strong id="cash" aria-label="Corporate funds">$25</strong></div><div class="income" title="Actual delivered income per second"><strong id="income" aria-label="Delivered income">$0/s</strong></div></div><div id="next-goal" class="goal-hud"><div class="goal-copy"><span id="goal-label"></span><span id="goal-percent"></span></div><div id="goal-track" class="goal-track" role="progressbar" aria-label="Current goal progress" aria-valuemin="0" aria-valuemax="100"><i id="goal-fill"></i></div></div><nav class="hud-actions"><button id="data-open">Settings</button><button id="research-open">Research</button></nav></div></main>\n    <aside id="planet-panel" class="planet-panel" aria-label="Planet management"></aside>\n    <div id="notice" class="game-notice" role="status" aria-live="polite" hidden></div><div id="discovery" class="discovery" role="status" aria-live="polite" hidden></div>\n    <div id="modal" class="modal-backdrop" hidden><section class="modal-window" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><div><small>CORPORATE COMMAND</small><h2 id="modal-title"></h2></div><button id="modal-close" aria-label="Close panel">×</button></header><div id="modal-body"></div></section></div>`;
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
    let holds = [], productionFrame = () => {}, refreshPanel = () => {}, refreshModal = () => {}, bulk = 1, noticeTimer, revealTimer, modalFocus, revealAnimation;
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
            notify(id === 'europa' ? "Establish Mars to discover Europa." : "Establish Europa to reveal the outer planets.");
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
        card.append(heading, improvement, buy);
        parent.append(card);
        holds.push(holdToRepeat(buy, (() => simulation.buyUpgrade(ui.selectedPlanet, ui.selectedDepartment, kind, bulk)), {
            delay: 180,
            interval: 110,
            minInterval: 45,
            rampDuration: 500,
            onPurchased: () => {
                changed();
            }
        }));
        return () => {
            const offer = simulation.upgradeOffer(ui.selectedPlanet, ui.selectedDepartment, kind, bulk);
            level.textContent = `LV ${offer.level}${offer.count ? ` → ${offer.nextLevel}` : ""}`;
            const metric = value => kind === 'engine' ? value.seconds : kind === 'transport' ? value.capacity : value;
            const format = value => kind === 'value' ? unitMoney(value) : kind === 'speed' ? (value*60).toFixed(1) : kind === 'engine' ? tripTime(value) : formatNumber(value);
            const unit = kind === 'value' ? ' / unit' : kind === 'speed' ? ' units/min' : kind === 'engine' ? ' delivery time' : ' cargo';
            feel.number(improvement,[metric(offer.before),metric(offer.after)],values=>`${format(values[0])} \u2192 ${format(values[1])}${unit}`);
            buy.textContent = offer.max ? "MAXIMUM" : offer.count ? `+${offer.count}  /  ${formatMoney(offer.cost)}` : "More funds needed";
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
                img.src = productArt(d.catalog[0]);
                img.alt = d.catalog[0].name;
                row.append(img, el("span", "", d.name));
                preview.append(row);
            }
            panel.append(preview);
            panel.append(el("p", "panel-note", `World value \u00d7${config.factor}. Three departments. Automatic exports to Earth.`));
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
        const summary = el("div", "planet-summary"), actual = stat("DELIVERED / SEC", "$0"), projected = stat("POTENTIAL EXPORT", "$0"), waiting = stat("WAITING", "0"), transit = stat("IN TRANSIT", "0");
        summary.append(actual, projected, waiting, transit);
        overview.append(summary);
        const tabs = el("div", "department-tabs");
        const tabEntries = [];
        overview.append(tabs);
        for (const type of config.departments) {
            const d = departmentById[type], tab = button(d.name, (() => {
                ui.selectedDepartment = type;
                renderPanel();
            }), `${type === ui.selectedDepartment ? "selected " : ""}${planet.departments[type].owned ? "" : "locked"}`);
            tab.setAttribute("aria-pressed", String(type === ui.selectedDepartment));
            tabs.append(tab);
            tabEntries.push([type, tab]);
        }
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
            hero.append(productImage, details);
            details.append(el("small", "eyebrow", cleanType(type)), productName, value, description);
            productSection.append(hero, artTag);
            const production=el('div','production-meter'),productionInfo=el('div','production-meter-info');
            const productionRate=el('span'),productionTrack=el('div','production-track'),productionFill=el('i');
            productionInfo.append(el('small','','Production'),productionRate);
            productionTrack.append(productionFill);production.append(productionInfo,productionTrack);productSection.append(production);
            productionTrack.setAttribute('role','progressbar');productionTrack.setAttribute('aria-label','Next manufactured unit');
            productionTrack.setAttribute('aria-valuemin','0');productionTrack.setAttribute('aria-valuemax','100');
            const meter=new ProductionMeter();
            productionFrame=()=>{
                const rate=simulation.rate(id,type),units=simulation.productionUnits?.get(`${id}:${type}`)??0;
                const sample=meter.sample(units,simulation.elapsed,simulation.fraction,rate);
                productionFill.style.transform=`scaleX(${sample.progress})`;
                productionTrack.setAttribute('aria-valuenow',String(Math.round(sample.progress*100)));
                productionRate.textContent=`${formatNumber(rate*60)} / min`;
                if(sample.completed>0) {
                    feel.animate(productionTrack,'production',[{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:260});
                    feel.burst(productionTrack,config.accent,4);
                }
            };
            const progress = el("div", "discovery-progress"), track = el("div", "progress-track"), fill = el("i"), level = el("span"), next = button("Collection ›", (() => openCollection(type)), "text-button");
            track.append(fill);
            progress.append(level, track, next);
            productSection.append(progress);
            const batch = el("div", "bulk-controls");
            const batchButtons = [];
            if (d.value < 25 && ![1, 10].includes(bulk)) bulk = 1;
            for (const amount of [ 1, 10, 100, "max" ]) {
                const b = button(amount === "max" ? "MAX" : `×${amount}`, (() => {
                    bulk = amount;
                    renderPanel();
                }), bulk === amount ? "selected" : "");
                batch.append(b);
                batchButtons.push([amount, b]);
            }
            upgradeSection.append(batch);
            const upgrades = el("div", "upgrade-pair");
            upgradeSection.append(upgrades);
            const valueRefresh = attachUpgrade(upgrades, "value", "Product value"), speedRefresh = attachUpgrade(upgrades, "speed", "Production speed");
            const logistics = el('div', 'logistics-controls');
            upgrades.append(logistics);
            const transportRefresh = attachUpgrade(logistics, "transport", "Cargo fleet");
            const engines = el('div', 'engine-controls');
            logistics.append(engines);
            const engineRefresh = attachUpgrade(engines, 'engine', 'Engine speed');

            let lastProduct = "";
            refreshPanel = () => {
                updateSummary();
                const product = simulation.product(id, type), p = simulation.progress(id, type);
                if (lastProduct !== product.id) {
                    lastProduct = product.id;
                    productImage.src = productArt(product);
                    productImage.alt = product.name;
                    productName.textContent = product.name;
                    description.textContent = product.description;
                    artTag.textContent = productArtLabel(product);
                }
                value.textContent = `${unitMoney(product.price)} / unit`;
                level.textContent = p.next ? `Lv ${d.value} / ${p.next.unlockLevel} \u00b7 Next discovery \u00d7${(simulation.product(id,type,p.next.unlockLevel).price/product.price).toFixed(2)}` : `Lv ${d.value} \u00b7 Collection complete`;
                fill.style.width = `${p.fraction * 100}%`;
                track.setAttribute("role", "progressbar");
                track.setAttribute("aria-label", "Next product discovery");
                track.setAttribute("aria-valuenow", String(Math.round(p.fraction * 100)));
                track.setAttribute("aria-valuemin", "0");
                track.setAttribute("aria-valuemax", "100");
                valueRefresh();
                speedRefresh();
                transportRefresh();
                engineRefresh();
                logistics.hidden = !simulation.logisticsVisible(id);
                engines.hidden = planet.transport < 3 && planet.engine === 1;
                for (const [amount, b] of batchButtons) b.hidden = d.value < 25 && [100, 'max'].includes(amount);
            };
        }
        function updateSummary() {
            for (const [type, tab] of tabEntries) {
                tab.hidden = !simulation.departmentVisible(id, type);
                markAffordable(tab, ui.attention?.planets[id]?.departments[type] ?? false);
            }
            const r = simulation.report(id);
            actual.querySelector("strong").textContent = moneyRate(r.deliveredRate);
            projected.querySelector("strong").textContent = moneyRate(r.projected);
            waiting.querySelector("strong").textContent = formatNumber(r.waiting);
            transit.querySelector("strong").textContent = formatNumber(r.inTransit);
        }
        refreshPanel();
    }
    function renderHeadquarters() {
        panel.append(el("h2", "", "Earth"));
        const stats = el("div", "planet-summary");
        panel.append(stats);
        for (const config of planets) {
            const b = button(`${config.name}  ›`, (() => selectPlanet(config.id)), "headquarters-planet");
            panel.append(b);
        }
        const prestige = button("Galaxy charter / Prestige ›", openPrestige, "buy-button");
        panel.append(prestige);
        refreshPanel = () => {
            stats.replaceChildren(stat("DELIVERED INCOME", moneyRate(simulation.deliveredRate())), stat("WORLDS", `${Object.values(simulation.planets).filter((p => p.owned)).length}/6`), stat("PERMANENT CHARTERS", String(simulation.charters)), stat("ALL-TIME DELIVERED", formatMoney(simulation.stats.earned)));
        };
        refreshPanel();
    }
    function showModal(title) {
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
        body.append(el("p", "panel-note", "Buy research in order. Every earlier upgrade must be completed before the next. Research stays permanent across galaxy prestige."));
        const list = el('ol', 'research-list');
        body.append(list);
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
            for (const tech of research) {
                const offer = simulation.researchOffer(tech.id), v = cards.get(tech.id);
                v.card.className = `research-node research-row ${offer.done ? "researched" : offer.available ? "available" : "locked"}`;
                v.requirement.textContent = offer.requirement;
                v.buy.textContent = offer.done ? "✓ RESEARCHED" : `Research / ${formatMoney(tech.cost)}`;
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
            img.src = productArt(product);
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
        lost.append(el("h3", "", "RESETS"), el("p", "", "Planet ownership, department levels, transport levels, waiting goods, cargo in transit and current cash. Restart with $25 and Venus / Fresh Picks."));
        kept.append(el("h3", "", "RETAINS"), el("p", "", "Every researched technology, all discovered product records, lifetime statistics, sound/effect preferences and permanent charters."));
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
    function showReset() {
        showModal("Reset all progress?");
        body.append(el("p", "panel-note", "This clears your money, worlds, upgrades, research, discoveries and permanent charters. Start again with $25 and Fresh Picks level 1 on Venus. Sound and effects settings are kept."));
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
        ui.scene?.receive(events);
        const paid = events.filter((e => e.kind === "delivery")).reduce(((n, e) => n + e.value), 0);
        if (paid > 0) sounds.play("cash");
        if(events.some(e=>e.kind==='prestige'))resetFeedback();
        const feedback=events.filter(event=>unlocks.accept(event));
        const discoveries=feedback.filter(e=>e.kind==='product');
        const established=feedback.filter(e=>e.kind==='planet').at(-1);
        if(established)revealPlanet(established);
        else if(discoveries.length)reveal(discoveries.at(-1));
        const upgrades=new Map();
        for(const event of events)if((event.kind==='upgrade'||event.kind==='breakthrough')&&event.planetId===ui.selectedPlanet&&
            (['transport','engine'].includes(event.upgrade)||event.department===ui.selectedDepartment))upgrades.set(event.upgrade??event.kind,event);
        for(const kind of upgrades.keys()) {
            const card=panel.querySelector(`[data-upgrade="${kind}"]`);
            if(card)feel.upgrade(card,kind);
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
    }
    function reveal(event) {
        const notice = get("discovery");
        notice.replaceChildren();
        notice.hidden = false;
        notice.style.setProperty("--accent", planetById[event.planetId].accent);
        const image = el("img");
        image.src = productArt(event.product);
        image.alt = event.product.name;
        const copy = el("div");
        copy.append(el("small", "eyebrow", `NEW PRODUCT UNLOCKED / ${cleanType(event.department)}`), el("strong", "", event.product.name), el("span", "", `${unitMoney(event.previous.price)} → ${unitMoney(event.product.price)} / unit · ${(event.rate * 60).toFixed(1)}/min`));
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
            selected?panel.querySelector('.department-tabs .selected'):null,planetById[event.planetId].accent);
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
        get("income").textContent = moneyRate(simulation.deliveredRate());
        const nextResearch = research.filter((r => simulation.researchOffer(r.id).available)).sort(((a, b) => a.cost - b.cost))[0];
        const researchButton = get("research-open");
        researchButton.hidden = false;
        markAffordable(researchButton, ui.attention.research);
        researchButton.style.setProperty("--funded", `${nextResearch ? Math.min(100, simulation.money / nextResearch.cost * 100) : 100}%`);
        researchButton.title = nextResearch ? `Next research: ${nextResearch.name} / ${formatMoney(nextResearch.cost)} / ${Math.min(100, Math.floor(simulation.money / nextResearch.cost * 100))}% funded` : "All currently available research completed";
        feel.balance(get("cash"),simulation.money);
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
    get("data-open").addEventListener("click", openData);
    function destroy() {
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
