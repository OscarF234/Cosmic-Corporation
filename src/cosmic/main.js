import './tutorial.css';
import {ProgressionTester} from './progressionTesting.js';
import {createSaveScheduler,performanceMode,renderDimensions} from './performance.js';
import './fleet.css';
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
    let writable = true, warning = "", recovered = false, migrated = false, offline, ui, scene, tester;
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
        if(tester?.active)return false; // Test fixtures never reach normal storage.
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
    const saves=createSaveScheduler(save);
    tester=new ProgressionTester(simulation,{checkpoint:()=>{if(!saves.flush())throw Error('Your current save must be writable before starting a temporary test.');}});
    ui = createCosmicUI(simulation, store, {
        tester,onboardingReady:()=>writable,
        save: () => tester?.active || !writable ? false : saves.request(),
        onImport(data) {
            if(tester.active)throw Error('Return to your save before importing progress.');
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
            if(tester.active)throw Error('Return to your save before resetting progress.');
            resetCosmicProgress(simulation, store);
            if (scene) scene.lastClock = Date.now();
            writable = true;
            storageError = false;
        }
    });
    scene = new CosmicScene(simulation, ui, () => saves.flush());
    const container = document.getElementById("space-container");
    const dimensions = () => renderDimensions(container.clientWidth,container.clientHeight,ui.settings);
    const initial=dimensions();
    const game = new Game({
        type: AUTO,
        parent: container,
        backgroundColor: "#091322",
        antialias: true,
        pixelArt: false,
        roundPixels: false,
        fps:{target:60,limit:performanceMode(ui.settings).fps},
        input: {
            activePointers: 2
        },
        scale: {
            mode: Scale.NONE,
            zoom: 1/initial.density,
            width:initial.width,height:initial.height
        },
        scene: [ scene ]
    });
    const applyPerformance=()=>{
        const {width,height,density}=dimensions();
        // Phaser 4 starts in its limited-FPS loop; changing this threshold keeps
        // its existing requestAnimationFrame loop and wall-clock simulation.
        game.loop.fpsLimit=performanceMode(ui.settings).fps;
        game.loop._limitRate=1000/game.loop.fpsLimit;
        if(game.scale.zoom!==1/density)game.scale.setZoom(1/density);
        if (game.scale.width !== width || game.scale.height !== height) game.scale.resize(width, height);
    };
    ui.applyPerformance=applyPerformance;
    const resize = new ResizeObserver(applyPerformance);
    game.events.once("ready", (() => resize.observe(container)));
    game.events.once("destroy", (() => {resize.disconnect();saves.flush();saves.cancel();}));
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
import './planetDock.css';
import './shortGoals.css';
