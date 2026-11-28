import { planets, planetById, departmentById, research, systems, galaxyThemes } from "./data.js";

import { productArt, productArtLabel } from "./productArt.js";

import { createArtPreview } from "./artPreview.js";

import { planetPortrait } from "./planetArt.js";

import { GameSounds, defaultFeelSettings } from "../game/ui/gameFeel.js";

import { formatMoney, formatNumber } from "../game/ui/formatNumber.js";

import { holdToRepeat } from "../game/ui/holdToRepeat.js";

import { captureCosmicSave, validateCosmicSave, migrateLegacy } from "./save.js";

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

const animate = (node, frames, options, settings) => settings.intensity !== "reduced" ? node.animate?.(frames, options) : null;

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
    app.innerHTML = `<header class="command-bar"><div class="corporation-brand"><b class="corp-mark">C<span>✦</span>C</b><div><strong>COSMIC CORPORATION</strong><small id="galaxy-title"></small></div></div><div class="balance"><small>CORPORATE FUNDS</small><strong id="cash">$25</strong></div><div class="income"><small>DELIVERED</small><strong id="income">$0/s</strong></div><nav><button id="research-open">✦ Research</button><button id="data-open">Data / Settings</button></nav></header>\n    <main class="space-stage"><div id="space-container" role="img" aria-label="Planetary corporation. Select a planet to manage departments. Drag to pan and scroll to zoom."></div><div class="space-heading"><small id="system-title"></small><h1>From small beginnings.<br><span>To cosmic possibilities.</span></h1></div><div class="map-help">AUTOMATIC EXPORTS → EARTH HQ</div><div id="planet-shortcuts" class="planet-shortcuts"></div><div class="camera-tools"><button id="zoom-out" aria-label="Zoom out">−</button><button id="map-home">Fit system</button><button id="zoom-in" aria-label="Zoom in">+</button></div><div class="system-switch" id="system-switch"></div><div id="next-goal" class="next-goal"></div></main>\n    <aside id="planet-panel" class="planet-panel" aria-label="Planet management"></aside>\n    <div id="notice" class="game-notice" role="status" aria-live="polite" hidden></div><div id="discovery" class="discovery" role="status" aria-live="polite" hidden></div>\n    <div id="modal" class="modal-backdrop" hidden><section class="modal-window" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><div><small>CORPORATE COMMAND</small><h2 id="modal-title"></h2></div><button id="modal-close" aria-label="Close panel">×</button></header><div id="modal-body"></div></section></div>`;
    const get = id => document.getElementById(id), panel = get("planet-panel"), modal = get("modal"), body = get("modal-body");
    const settings = defaultFeelSettings(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
    try {
        const old = JSON.parse(localStorage.getItem("cosmic-presentation"));
        if (old) {
            if ([ "reduced", "normal", "high" ].includes(old.intensity)) settings.intensity = old.intensity;
            if (Number.isFinite(old.volume)) settings.volume = Math.max(0, Math.min(1, old.volume));
            settings.muted = old.muted === true;
        }
    } catch {}
    app.dataset.effects = settings.intensity;
    const sounds = new GameSounds(settings);
    const ui = {
        simulation: simulation,
        settings: settings,
        sounds: sounds,
        system: "sol",
        selectedPlanet: "venus",
        selectedDepartment: "fruit",
        bindScene(scene) {
            ui.scene = scene;
        },
        selectPlanet: selectPlanet,
        update: update,
        processEvents: processEvents,
        notify: notify,
        destroy: destroy
    };
    let holds = [], refreshPanel = () => {}, refreshModal = () => {}, bulk = 1, noticeTimer, revealTimer, modalFocus, lastCash = null, cashFrame, counterValue = simulation.money, revealAnimation;
    const unlockAudio = () => sounds.unlock();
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
        if (id && !simulation.canAccess(id)) {
            notify("Research CURVATURE PROPULSION to reach this star system.");
            return;
        }
        if (id && planetById[id].system !== ui.system) ui.system = planetById[id].system;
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
        const improvement = el("div", "upgrade-improvement"), potential = el("small", "upgrade-potential"), buy = el("button", "buy-button");
        buy.type = "button";
        card.append(heading, improvement, potential, buy);
        parent.append(card);
        holds.push(holdToRepeat(buy, (() => simulation.buyUpgrade(ui.selectedPlanet, ui.selectedDepartment, kind, bulk)), {
            delay: 180,
            interval: 110,
            minInterval: 45,
            rampDuration: 500,
            onPurchased: () => {
                changed();
                animate(card, [ {
                    borderColor: "#95f0d5"
                }, {
                    borderColor: "#29465a"
                } ], {
                    duration: 350
                }, settings);
            }
        }));
        return () => {
            const offer = simulation.upgradeOffer(ui.selectedPlanet, ui.selectedDepartment, kind, bulk);
            level.textContent = `LV ${offer.level}${offer.count ? ` → ${offer.nextLevel}` : ""}`;
            improvement.textContent = kind === "value" ? `${unitMoney(offer.before)} → ${unitMoney(offer.after)} / unit` : kind === "speed" ? `${(offer.before * 60).toFixed(1)} → ${(offer.after * 60).toFixed(1)} units/min` : kind === 'engine' ? `${tripTime(offer.before.seconds)} → ${tripTime(offer.after.seconds)} delivery time` : `${formatNumber(offer.before.capacity)} → ${formatNumber(offer.after.capacity)} cargo`;
            potential.textContent = `Potential ${moneyRate(offer.projectedBefore)} → ${moneyRate(offer.projectedAfter)}`;
            potential.hidden = true;
            buy.textContent = offer.max ? "MAXIMUM" : offer.count ? `+${offer.count}  /  ${formatMoney(offer.cost)}` : "More funds needed";
            buy.disabled = !offer.canBuy;
        };
    }
    function renderPanel() {
        stopHolds();
        panel.replaceChildren();
        refreshPanel = () => {};
        const id = ui.selectedPlanet;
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
        names.append(el("small", "eyebrow", config.title), el("h2", "", config.name), el("p", "", config.description));
        title.append(portrait, names);
        panel.append(title);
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
            panel.append(el("p", "panel-note", "One world. Three departments. Automatic exports to Earth."));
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
            };
            refreshPanel();
            return;
        }
        const summary = el("div", "planet-summary"), actual = stat("DELIVERED / SEC", "$0"), projected = stat("POTENTIAL EXPORT", "$0"), waiting = stat("WAITING", "0"), transit = stat("IN TRANSIT", "0");
        summary.append(actual, waiting);
        panel.append(summary);
        const statistics = el('details', 'production-details'), detailStats = el('div', 'planet-summary');
        detailStats.append(projected, transit);
        statistics.append(el('summary', '', 'Production & shipping details'), detailStats,
            el('p', 'panel-note', 'Potential assumes steady production and available cargo. Only delivered goods pay cash.'));
        panel.append(statistics);
        const tabs = el("div", "department-tabs");
        const tabEntries = [];
        panel.append(tabs);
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
            };
        } else {
            const hero = el("article", "product-hero"), productImage = el("img"), details = el("div", "product-copy"), productName = el("h3"), value = el("strong", "product-value"), description = el("p"), artTag = el("small", "art-source");
            hero.append(productImage, details);
            details.append(el("small", "eyebrow", cleanType(type)), productName, value, description);
            controls.append(hero, artTag);
            const progress = el("div", "discovery-progress"), track = el("div", "progress-track"), fill = el("i"), level = el("span"), next = button("Collection ›", (() => openCollection(type)), "text-button");
            track.append(fill);
            progress.append(level, track, next);
            controls.append(progress);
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
            controls.append(batch);
            const upgrades = el("div", "upgrade-pair");
            controls.append(upgrades);
            const valueRefresh = attachUpgrade(upgrades, "value", "Product value"), speedRefresh = attachUpgrade(upgrades, "speed", "Production speed");
            const breakthrough = el('article', 'upgrade-unit'), breakthroughName = el('strong'), breakthroughCopy = el('p', 'panel-note');
            const breakthroughBuy = button('', () => {
                const offer = simulation.breakthroughOffer(id, type);
                if (simulation.buyBreakthrough(id, type)) {
                    changed();
                    notify(`${cleanType(type)}: ${offer.name} — ×${offer.multiplier} product value.`);
                }
            }, 'buy-button');
            breakthrough.append(breakthroughName, breakthroughCopy, breakthroughBuy);
            controls.append(breakthrough);
            const logistics = el('div', 'logistics-controls'), transportHeading = el("div", "transport-heading");
            transportHeading.append(el("strong", "", "AUTOMATIC TRANSPORT"), el("small", "", "Shared by this planet’s departments"));
            logistics.append(transportHeading);
            controls.append(logistics);
            const transportRefresh = attachUpgrade(logistics, "transport", "Cargo fleet");
            const engines = el('details', 'engine-controls');
            engines.append(el('summary', '', 'Ship engines'));
            logistics.append(engines);
            const engineRefresh = attachUpgrade(engines, 'engine', 'Engine speed');
            engines.append(el('p', 'panel-note', 'Engines reduce delivery time and improve fleet turnaround. Upgrades continue to level 200.'));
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
                level.textContent = p.next ? `Lv ${d.value} / ${p.next.unlockLevel} · Next discovery` : `Lv ${d.value} · Collection complete`;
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
                const offer = simulation.breakthroughOffer(id, type);
                breakthrough.hidden = offer.max || d.value < 25 && d.mastery === 0;
                if (!offer.max) {
                    breakthroughName.textContent = offer.name;
                    breakthroughCopy.textContent = offer.requirement || `Breakthrough: ×${offer.multiplier} value for every new ${cleanType(type)} product.`;
                    breakthroughBuy.hidden = !offer.available;
                    breakthroughBuy.textContent = `Unlock breakthrough / ${formatMoney(offer.cost)}`;
                    breakthroughBuy.disabled = !offer.canBuy;
                }
            };
        }
        function updateSummary() {
            for (const [type, tab] of tabEntries) tab.hidden = !simulation.departmentVisible(id, type);
            const r = simulation.report(id);
            actual.querySelector("strong").textContent = moneyRate(r.deliveredRate);
            projected.querySelector("strong").textContent = moneyRate(r.projected);
            waiting.querySelector("strong").textContent = formatNumber(r.waiting);
            transit.querySelector("strong").textContent = formatNumber(r.inTransit);
        }
        refreshPanel();
    }
    function renderHeadquarters() {
        panel.append(el("small", "eyebrow", "EARTH / CORPORATE HEADQUARTERS"), el("h2", "", "The bigger picture"));
        const text = el("p", "panel-note", "Every established world produces automatically. Your cargo arrives here, and only then earns money.");
        panel.append(text);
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
        showModal("Research & breakthroughs");
        body.append(el("p", "panel-note", "Choose your next advantage. Research is permanent, including across galaxy prestige."));
        const board = el("div", "research-board"), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.classList.add("research-links");
        board.append(svg);
        body.append(board);
        const grid = el("div", "research-grid");
        board.append(grid);
        const cards = new Map;
        for (const branch of [ "Manufacturing", "Logistics", "Business", "Space Technology" ]) {
            const column = el("section", "research-column");
            column.append(el("h3", "", branch));
            grid.append(column);
            for (const tech of research.filter((r => r.branch === branch))) {
                const card = el("article", "research-node"), title = el("h4");
                card.dataset.research = tech.id;
                title.append(el("span", "research-symbol", symbol(tech.icon)), document.createTextNode(tech.name));
                const requirement = el("small", "research-requirement"), buy = button("", (() => {
                    if (simulation.buyResearch(tech.id)) {
                        changed();
                    }
                }), "research-buy");
                card.append(title, el("p", "", tech.description), requirement, buy);
                column.append(card);
                cards.set(tech.id, {
                    card: card,
                    buy: buy,
                    requirement: requirement
                });
            }
        }
        const connect = () => {
            const bounds = board.getBoundingClientRect();
            svg.setAttribute("width", String(board.scrollWidth));
            svg.setAttribute("height", String(board.scrollHeight));
            svg.replaceChildren();
            for (const tech of research) for (const parent of tech.requires) {
                const a = cards.get(parent).card.getBoundingClientRect(), b = cards.get(tech.id).card.getBoundingClientRect(), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
                const x1 = a.left - bounds.left + a.width / 2, y1 = a.bottom - bounds.top, x2 = b.left - bounds.left + b.width / 2, y2 = b.top - bounds.top;
                path.setAttribute("d", `M${x1},${y1} C${x1},${y1 + 20} ${x2},${y2 - 20} ${x2},${y2}`);
                path.setAttribute("fill", "none");
                path.setAttribute("stroke", simulation.researched.includes(parent) ? "#63bda9" : "#3b4a68");
                path.setAttribute("stroke-width", "2");
                svg.append(path);
            }
        };
        refreshModal = () => {
            for (const tech of research) {
                const offer = simulation.researchOffer(tech.id), v = cards.get(tech.id);
                v.card.className = `research-node ${offer.done ? "researched" : offer.available ? "available" : "locked"}`;
                v.requirement.textContent = offer.requirement;
                v.buy.textContent = offer.done ? "✓ RESEARCHED" : `Research / ${formatMoney(tech.cost)}`;
                v.buy.disabled = !offer.canBuy;
            }
            requestAnimationFrame((() => {
                if (!modal.hidden) connect();
            }));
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
                ui.system = "sol";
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
        for (const mode of [ "reduced", "normal", "high" ]) intensity.add(new Option(mode[0].toUpperCase() + mode.slice(1), mode));
        intensity.value = settings.intensity;
        const intensityLabel = el("label", "", "Effects intensity");
        intensityLabel.append(intensity);
        section.append(intensityLabel);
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
        section.append(mute, el("small", "panel-note", "Lightweight synthesized sound prototypes. Volume affects new cues."));
        const savePrefs = () => {
            app.dataset.effects = settings.intensity;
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
                clearTimeout(revealTimer);
                revealAnimation?.cancel();
                get("discovery").hidden = true;
                ui.system = "sol";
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
                ui.system = "sol";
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
        if (paid > 0) {
            sounds.play("cash");
            animate(get("cash"), [ {
                color: "#b7ffe1",
                transform: "scale(1.05)"
            }, {
                color: "#ffe2a4",
                transform: "none"
            } ], {
                duration: 350,
                easing: "ease-out"
            }, settings);
        }
        const discoveries = events.filter((e => e.kind === "product"));
        if (discoveries.length) reveal(discoveries.at(-1));
        if (events.some((e => e.kind === "upgrade"))) sounds.play("upgrade");
        if (events.some((e => e.kind === "planet" || e.kind === "department"))) {
            sounds.play("department");
            if (ui.selectedPlanet) renderPanel();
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
        copy.append(el("small", "eyebrow", `${planetById[event.planetId].name} / ${cleanType(event.department)}`), el("strong", "", event.product.name), el("span", "", `${formatMoney(event.previous.price)} → ${formatMoney(event.product.price)} / unit · ${(event.rate * 60).toFixed(1)}/min`));
        notice.append(image, copy);
        revealAnimation?.cancel();
        clearTimeout(revealTimer);
        revealAnimation = animate(notice, [ {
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
            duration: 550,
            easing: "cubic-bezier(.2,.8,.2,1)"
        }, settings);
        const hero = panel.querySelector(".product-hero img");
        if (hero) animate(hero, [ {
            transform: "scale(.92)"
        }, {
            transform: "scale(1.08)",
            offset: .6
        }, {
            transform: "scale(1)"
        } ], {
            duration: 520,
            easing: "ease-out"
        }, settings);
        revealTimer = setTimeout((() => notice.hidden = true), 2600);
        sounds.play("unlock");
    }
    function update() {
        get("galaxy-title").textContent = `${galaxyThemes[simulation.galaxy % 2].name.toUpperCase()} / GALAXY ${simulation.galaxy + 1}`;
        get("system-title").textContent = systems.find((s => s.id === ui.system)).subtitle;
        get("income").textContent = moneyRate(simulation.deliveredRate());
        const nextResearch = research.filter((r => simulation.researchOffer(r.id).available)).sort(((a, b) => a.cost - b.cost))[0];
        const researchButton = get("research-open");
        researchButton.hidden = !simulation.researchVisible();
        researchButton.style.setProperty("--funded", `${nextResearch ? Math.min(100, simulation.money / nextResearch.cost * 100) : 100}%`);
        researchButton.title = nextResearch ? `Next research: ${nextResearch.name} / ${formatMoney(nextResearch.cost)} / ${Math.min(100, Math.floor(simulation.money / nextResearch.cost * 100))}% funded` : "All currently available research completed";
        if (lastCash !== simulation.money) {
            lastCash = simulation.money;
            cancelAnimationFrame(cashFrame);
            const start = counterValue, target = simulation.money, startAt = performance.now();
            const draw = now => {
                const t = settings.intensity === "reduced" || target < start ? 1 : Math.min(1, (now - startAt) / 180);
                counterValue = start + (target - start) * (1 - (1 - t) ** 2);
                get("cash").textContent = formatMoney(counterValue);
                if (t < 1) cashFrame = requestAnimationFrame(draw);
            };
            cashFrame = requestAnimationFrame(draw);
            get("cash").setAttribute("aria-label", `Available cash ${formatMoney(target)}`);
        }
        get('next-goal').textContent = `NEXT GOAL / ${simulation.nextGoal().text} →`;
        get('system-switch').hidden = !simulation.planets.mars.owned && !simulation.researched.includes('curvature');
        refreshPanel();
        if (!modal.hidden) refreshModal();
        for (const b of get("system-switch").children) {
            b.disabled = b.dataset.system === "asterion" && !simulation.researched.includes("curvature");
            b.setAttribute("aria-pressed", String(b.dataset.system === ui.system));
        }
        for (const b of get("planet-shortcuts").children) {
            const id = b.dataset.planet;
            b.classList.toggle("selected", id === ui.selectedPlanet);
            b.hidden = planetById[id].system !== ui.system || id === 'europa' && !simulation.planets.mars.owned && !simulation.planets.europa.owned;
            b.classList.toggle("affordable", simulation.planetOffer(id).canBuy);
        }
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
    for (const config of planets) {
        const b = button(config.name, (() => selectPlanet(config.id)));
        b.dataset.planet = config.id;
        get("planet-shortcuts").append(b);
    }
    for (const system of systems) {
        const b = button(system.name, (() => {
            ui.system = system.id;
            selectPlanet(planets.find((p => p.system === system.id)).id);
        }));
        b.dataset.system = system.id;
        get("system-switch").append(b);
    }
    get("zoom-in").addEventListener("click", (() => ui.scene?.zoom(1.25)));
    get("zoom-out").addEventListener("click", (() => ui.scene?.zoom(.8)));
    get("map-home").addEventListener("click", (() => {
        if (ui.scene) {
            ui.scene.target.x = 550;
            ui.scene.target.y = 430;
            ui.scene.fit();
        }
    }));
    function destroy() {
        stopHolds();
        clearTimeout(noticeTimer);
        clearTimeout(revealTimer);
        cancelAnimationFrame(cashFrame);
        revealAnimation?.cancel();
        sounds.destroy();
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
