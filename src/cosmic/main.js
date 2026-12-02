import { AUTO, Game, Scale } from "phaser";

import { CosmicSimulation } from "./simulation.js";

import { createCosmicStore, restoreCosmicSave, resetCosmicProgress } from "./save.js";

import { createCosmicUI } from "./ui.js";

import { CosmicScene } from "./SpaceScene.js";

import { showOfflineEarnings } from "./offlineEarnings.js";

import "./style.css";

import "./offlineEarnings.css";
import "./purchaseAlerts.css";
import "./researchList.css";
import "./uiClarity.css";

export default function startCosmicCorporation() {
    const simulation = new CosmicSimulation(), store = createCosmicStore();
    let writable = true, warning = "", recovered = false, migrated = false, offline, ui, scene;
    try {
        const saved = store.load();
        if (saved) offline = restoreCosmicSave(simulation, saved);
        recovered = store.recovered;
        migrated = store.migrated;
    } catch (error) {
        writable = false;
        warning = `Save could not be loaded: ${error.message} Autosave is paused to preserve it. Download the original save or import a valid save in Data / Settings.`;
    }
    let storageError = false;
    const save = () => {
        if (!writable) return false;
        try {
            store.write(simulation);
            storageError = false;
            return true;
        } catch (error) {
            if (!storageError) ui?.notify(`Autosave failed: ${error.message} Export your corporation in Data / Settings.`, true);
            storageError = true;
            return false;
        }
    };
    ui = createCosmicUI(simulation, store, {
        save: save,
        onImport(data) {
            // Persist a validated candidate first; a failed import must not
            // replace the current run or overwrite an unreadable original.
            const candidate = new CosmicSimulation();
            restoreCosmicSave(candidate, data);
            store.write(candidate,{replaceUnreadable:true});
            simulation.restore(candidate.capture());
            simulation.clockAnchor=candidate.clockAnchor;
            if (scene?.lastClock) scene.lastClock = Date.now();
            writable = true;
            storageError = false;
        },
        onReset() {
            resetCosmicProgress(simulation, store);
            if (scene) scene.lastClock = Date.now();
            writable = true;
            storageError = false;
        }
    });
    scene = new CosmicScene(simulation, ui, save);
    const container = document.getElementById("space-container");
    // Phaser 4: render at 2x CSS density, retaining smooth PNGs and typography.
    const dimensions = () => ({
        width: Math.max(2, Math.round(container.clientWidth * 2)),
        height: Math.max(2, Math.round(container.clientHeight * 2))
    });
    const game = new Game({
        type: AUTO,
        parent: container,
        backgroundColor: "#091322",
        antialias: true,
        pixelArt: false,
        roundPixels: false,
        input: {
            activePointers: 2
        },
        scale: {
            mode: Scale.NONE,
            zoom: .5,
            ...dimensions()
        },
        scene: [ scene ]
    });
    const resize = new ResizeObserver((() => {
        const {width: width, height: height} = dimensions();
        if (game.scale.width !== width || game.scale.height !== height) game.scale.resize(width, height);
    }));
    game.events.once("ready", (() => resize.observe(container)));
    game.events.once("destroy", (() => resize.disconnect()));
    if (migrated && !warning && offline?.seconds<5) save();
    if (warning) ui.notify(warning, true); else if (recovered) ui.notify("Recovered your last good save. Autosave is active.");
    else if (migrated) ui.notify('Save updated for this version. Your original save is available in Settings.');
    if (!warning && offline?.seconds >= 5) {
        // Checkpoint credited earnings before displaying them. Continue only
        // dismisses the report; refreshing must never claim the same time twice.
        const summary = showOfflineEarnings({ ...offline, saved: save() });
        game.events.once("destroy", () => summary?.destroy());
    } else if (!warning && offline?.clockAdjusted) {
        ui.notify('The device clock moved backwards. Your progress is preserved; no extra offline time was credited.');
    } else if (!warning && !recovered) {
        try {
            if (store.legacy()) ui.notify("Your previous IdleEmpire save is preserved. Data / Settings offers an optional progress import.");
        } catch {}
    }
    return game;
}

import './crafting.css';

import './craftingResearch.css';
import './mapNavigation.css';
