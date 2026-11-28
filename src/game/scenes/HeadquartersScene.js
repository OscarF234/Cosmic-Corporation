import { Scene } from 'phaser';
import { departmentShip } from '../data/spaceship.js';
import { factoryView as buildingView, factoryFocus as buildingFocus } from '../data/planetFactory.js';
import { preloadPlanetFactoryArt } from '../art/headquartersAssets.js';
import { PlanetFactoryRenderer } from '../rendering/PlanetFactoryRenderer.js';
import { EmpireSimulation } from '../simulation/EmpireSimulation.js';
import { SimulationClock } from '../simulation/SimulationClock';
import { createUpgradeScreen } from '../ui/upgradeScreen';
import { createBuildScreen } from '../ui/buildScreen.js';
import { formatMoney } from '../ui/formatNumber.js';
import { pointerToWorld, isFixtureClick } from '../ui/fixtureInteractions';
import { captureSave, restoreSave, createSaveStore } from '../simulation/saveGame.js';
import { createSaveControls } from '../ui/saveControls.js';
import { planetFactoryCameraLimits as headquartersCameraLimits, clampPlanetFactoryCenter as clampHeadquartersCenter, initialPlanetFactoryCamera as initialHeadquartersCamera } from '../ui/planetFactoryCamera.js';
import { createFleetScreen } from '../ui/fleetScreen.js';
import { createShipSystemsScreen } from '../ui/shipSystemsScreen.js';
import { createBusinessNetworkView } from '../ui/businessNetworkView.js';
import { createGameFeelUI } from '../ui/gameFeel.js';

export class HeadquartersScene extends Scene {
    constructor() {
        super('Headquarters');
    }

    preload() { preloadPlanetFactoryArt(this); }

    create() {
        this.simulation = new EmpireSimulation();
        this.saveStore = createSaveStore();
        const saved = this.saveStore.load();
        this.savingEnabled = !saved.error;
        this.lastSavedJSON = null;
        if (saved.data) restoreSave(this.simulation, saved.data);
        this.simulation.network.queueOffline(Date.now()/1000);
        this.offlineNotice = document.createElement('div'); this.offlineNotice.className='offline-notice'; this.offlineNotice.hidden=true;
        this.offlineNotice.setAttribute('role','status'); document.getElementById('app').append(this.offlineNotice);
        this.simulationClock = new SimulationClock(this.simulation);
        this.gameFeel=createGameFeelUI();
        this.worldRenderer = new PlanetFactoryRenderer(this,{settings:this.gameFeel.settings,sound:kind=>this.gameFeel.sounds.play(kind),reveal:details=>this.gameFeel.reveal(details)});
        const changed = (event={}) => {
            if(event.purchase||(this.lastMoney!==null&&this.simulation.money<this.lastMoney))this.gameFeel.purchase();
            this.saveGame();
            const view = buildingView(this.simulation);
            const size = `${view.width}:${view.height}`;
            if (size !== this.lastBuildingSize) {
                this.lastBuildingSize = size;
                if (this.viewCenter) this.resizeCamera();
            }
        };
        this.upgradeScreen = createUpgradeScreen(this.simulation, { onChanged: changed,
            onSystem: kind => this.systemScreen.open(kind) });
        this.systemScreen = createShipSystemsScreen(this.simulation, { onChanged: changed,
            beforeOpen: () => { this.networkView?.close(); this.upgradeScreen.close(); this.buildScreen?.close(false); this.fleetScreen?.close(false); } });
        this.buildScreen = createBuildScreen(this.simulation, {
            beforeOpen: () => { this.networkView?.close(); this.upgradeScreen.close(); this.systemScreen.close(false); this.fleetScreen?.close(false); },
            onSelect: kind => this.systemScreen.open(kind),
            onChanged: changed,
            onBuilt: kind => {
                if(kind==='stall')this.gameFeel.sounds.play('department');
                if (kind === 'stall') this.switchBuilding(departmentShip(this.simulation.stalls.length - 1));
                this.updateShelfStock();
                if (kind === 'stall') this.focusShop(this.simulation.stalls.length - 1);
            }
        });
        this.fleetScreen = createFleetScreen(this.simulation, {
            beforeOpen: () => { this.networkView?.close(); this.upgradeScreen.close(); this.systemScreen.close(false); this.buildScreen.close(false); },
            onSelected: id => this.switchBuilding(id)
        });
        this.saveControls = createSaveControls({
            getSave: () => { this.simulation.network.lastWallTime=Date.now()/1000; return captureSave(this.simulation); },
            saveGame: () => this.saveGame(),
            resetGame: () => {
                if (!this.saveStore.reset()) {
                    this.saveControls.message('Could not reset the save. Browser storage is unavailable.');
                    return;
                }
                this.savingEnabled = false;
                window.location.reload();
            },
            importGame: data => {
                if (!this.saveStore.write(data)) {
                    this.saveControls.message('Could not import the save. Browser storage is unavailable.');
                    return;
                }
                this.savingEnabled = false;
                window.location.reload();
            }
        });
        if (saved.error) this.saveControls.message(saved.error);
        else this.saveGame();
        this.updateShelfStock();
        this.moneyLabel = document.getElementById('money-amount');
        this.lastMoney = null;
        this.updateMoneyDisplay();
        this.viewCenter = null;
        this.pan = null;
        this.pinch = null;
        this.touches = new Map();
        this.resizeCamera();
        this.input.setDefaultCursor('grab');
        this.input.on('pointerdown', this.startPan, this);
        this.input.on('pointermove', this.panCamera, this);
        this.input.on('pointerup', this.endPan, this);
        this.input.on('pointerupoutside', this.endPan, this);
        this.input.on('gameout', this.stopPan, this);
        this.input.on('wheel', this.zoomWheel, this);
        this.scale.on('resize', this.resizeCamera, this);
        this.game.events.on('blur', this.stopPan, this);
        this.onVisibilityChange = () => { this.advanceSimulation(); this.saveGame(); };
        document.addEventListener('visibilitychange', this.onVisibilityChange);
        this.onPageHide = () => this.saveGame();
        window.addEventListener('pagehide', this.onPageHide);
        this.saveTimer = window.setInterval(() => this.saveGame(), 2000);
        this.backgroundTimer = window.setInterval(() => {
            if (document.hidden) this.advanceSimulation();
        }, 1000);
        this.networkView = createBusinessNetworkView(this.simulation, {
            onChanged: changed,
            beforeOpen: () => { this.worldRenderer.feel.clear();this.upgradeScreen.close(); this.systemScreen.close(false); this.buildScreen.close(false); this.fleetScreen.close(false); },
            onFactory: () => { this.switchBuilding(0); this.focusShop(0); }
        });
        this.networkView.open();
        this.events.once('shutdown', () => {
            this.saveGame();
            window.clearInterval(this.saveTimer);
            window.clearInterval(this.backgroundTimer);
            window.removeEventListener('pagehide', this.onPageHide);
            document.removeEventListener('visibilitychange', this.onVisibilityChange);
            this.upgradeScreen.destroy();
            this.systemScreen.destroy();
            this.buildScreen.destroy();
            this.fleetScreen.destroy();
            this.networkView.destroy();
            this.offlineNotice.remove(); document.getElementById('app').inert=false;
            this.worldRenderer.destroy();
            this.gameFeel.destroy();
            this.saveControls.destroy();
            this.stopPan();
            this.scale.off('resize', this.resizeCamera, this);
            this.game.events.off('blur', this.stopPan, this);
            this.input.off('wheel', this.zoomWheel, this);
        });
    }

    update(time) {
        this.advanceSimulation();
        if (document.hidden || this.networkView?.opened) return;
        this.worldRenderer.update(this.simulation, time / 1000);
        this.updateShelfStock();
    }

    advanceSimulation() {
        const wasOffline=this.simulation.network.pendingOffline>0;
        const pending=this.simulation.network.processOffline(300);
        document.getElementById('app').inert=pending>0;
        this.offlineNotice.hidden=pending<=0;
        if(pending>0)this.offlineNotice.textContent=`Catching up on ${Math.ceil(pending/60)} minutes away...`;
        const catchingUp = this.simulationClock.advance();
        const events=this.simulation.network.drainFeedback();
        if(!document.hidden&&!wasOffline&&!catchingUp){
            this.gameFeel.cash(events);
            if(!this.networkView?.opened)this.worldRenderer.receive(events);
        }
        const sales = this.simulation.drainSaleEvents();
        if (!document.hidden && !catchingUp) {
            for (const sale of sales) if ((sale.shipId ?? 0) === this.simulation.selectedShip) this.showSaleText(sale);
        }
        this.updateMoneyDisplay();
        this.upgradeScreen.update();
        this.buildScreen.update();
        this.systemScreen.update();
        this.fleetScreen?.update();
        if (sales.length) this.saveGame();
    }

    saveGame() {
        if (!this.savingEnabled) return false;
        this.simulation.network.lastWallTime=Date.now()/1000;
        const data = captureSave(this.simulation);
        const json = JSON.stringify(data);
        if (json === this.lastSavedJSON) return true;
        const saved = this.saveStore.write(data);
        if (saved) this.lastSavedJSON = json;
        this.saveControls?.message(saved ? 'Saved on this browser' : 'Saving unavailable. Export a file to keep your progress.');
        return saved;
    }

    updateShelfStock() {
        this.worldRenderer.sync(this.simulation);
    }

    showSaleText(sale) {
        const at = buildingFocus(this.simulation.selectedShip?5:0,this.simulation);
        const text = this.add.text(at.x, at.y, `+${formatMoney(sale.amount)}`, {
            fontFamily: 'Arial, sans-serif', fontSize: '17px', fontStyle: 'bold',
            color: '#276b52', stroke: '#f5f2df', strokeThickness: 3,
            resolution: 2,
            padding: { x: 2, y: 2 }
        }).setOrigin(0.5, 1).setDepth(9000);
        this.saleTexts ??= new Set(); this.saleTexts.add(text);
        this.tweens.add({
            targets: text, y: text.y - 18, alpha: 0, duration: 1100,
            ease: 'Cubic.easeOut', onComplete: () => { this.saleTexts.delete(text); text.destroy(); }
        });
    }

    updateMoneyDisplay() {
        if (this.lastMoney === this.simulation.money) return;
        this.lastMoney = this.simulation.money;
        if (this.moneyLabel) this.gameFeel?.money(this.moneyLabel,this.lastMoney,this.tweens);
    }

    switchBuilding(id) {
        if (!this.simulation.selectShip(id)) return;
        this.saleTexts?.forEach(text => { this.tweens.killTweensOf(text); text.destroy(); });
        this.saleTexts?.clear();
        this.viewCenter = null; this.resizeCamera();
        this.worldRenderer.update(this.simulation, this.time.now / 1000);
        this.saveGame();
    }

    resizeCamera() {
        this.stopPan();
        const { width, height } = this.scale.gameSize;
        const frame = headquartersCameraLimits(buildingView(this.simulation), width, height, this.scale.zoom);
        const camera = this.cameras.main;
        const initial = initialHeadquartersCamera(width, height, this.scale.zoom, this.simulation);
        const center = this.viewCenter ?? initial.center;
        this.zoomLimits = frame;
        camera.setSize(width, height).setZoom(Math.max(frame.minZoom, Math.min(frame.maxZoom, this.viewCenter ? camera.zoom : initial.zoom)));
        camera.roundPixels = false;
        this.setCameraCenter(center);
    }

    focusShop(index) {
        const focus = buildingFocus(index,this.simulation);
        if (this.scale.gameSize.width * this.scale.zoom < 650) focus.x -= 30;
        this.setCameraCenter(focus);
    }

    setCameraCenter(center) {
        const camera = this.cameras.main;
        const bounded = clampHeadquartersCenter(buildingView(this.simulation), center, camera.width, camera.height, camera.zoom, this.scale.zoom);
        camera.centerOn(bounded.x, bounded.y);
        this.rememberCameraCenter();
    }

    zoomAt(zoom, screen, anchor) {
        const camera = this.cameras.main;
        const before = anchor ?? pointerToWorld(camera, screen);
        camera.setZoom(Math.max(this.zoomLimits.minZoom, Math.min(this.zoomLimits.maxZoom, zoom)));
        const after = pointerToWorld(camera, screen);
        this.setCameraCenter({ x: camera.scrollX + camera.width / 2 + before.x - after.x,
            y: camera.scrollY + camera.height / 2 + before.y - after.y });
    }

    zoomWheel(pointer, over, deltaX, deltaY) {
        this.zoomAt(this.cameras.main.zoom * Math.exp(-deltaY * 0.0015), pointer);
    }

    startPan(pointer) {
        if (pointer.wasTouch) {
            this.touches.set(pointer.id, pointer);
            if (this.touches.size === 2) {
                this.pan = null;
                const [a, b] = [...this.touches.values()];
                const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
                this.pinch = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom: this.cameras.main.zoom,
                    anchor: pointerToWorld(this.cameras.main, midpoint) };
                return;
            }
        }
        if (this.pan || (!pointer.wasTouch && !pointer.leftButtonDown())) return;
        this.pan = { id: pointer.id, x: pointer.x, y: pointer.y,
            downX: pointer.x, downY: pointer.y, tolerance: 6 / this.scale.zoom, dragged: false };
    }

    panCamera(pointer) {
        if (this.pinch && this.touches.size >= 2) {
            const [a, b] = [...this.touches.values()];
            this.zoomAt(this.pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.distance,
                { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, this.pinch.anchor);
            return;
        }
        if (!this.pan || pointer.id !== this.pan.id) {
            if (!this.pan) this.input.setDefaultCursor(this.fixtureUnderPointer(pointer) ? 'pointer' : 'grab');
            return;
        }
        if (!pointer.isDown) {
            this.stopPan();
            return;
        }
        if (!this.pan.dragged) {
            if (Math.hypot(pointer.x - this.pan.downX, pointer.y - this.pan.downY) <= this.pan.tolerance) return;
            this.pan.dragged = true;
            this.input.setDefaultCursor('grabbing');
        }
        const camera = this.cameras.main;
        // Pointer deltas are screen pixels; camera movement is measured in world pixels.
        this.setCameraCenter({ x: camera.scrollX + camera.width / 2 - (pointer.x - this.pan.x) / camera.zoom,
            y: camera.scrollY + camera.height / 2 - (pointer.y - this.pan.y) / camera.zoom });
        this.pan.x = pointer.x;
        this.pan.y = pointer.y;
        this.rememberCameraCenter();
    }

    endPan(pointer) {
        const clicked = isFixtureClick(this.pan, pointer);
        if (pointer.wasTouch) {
            this.touches.delete(pointer.id);
            this.pinch = null;
            const remaining = this.touches.values().next().value;
            if (remaining) {
                this.pan = { id: remaining.id, x: remaining.x, y: remaining.y,
                    downX: remaining.x, downY: remaining.y, dragged: true };
                return;
            }
        } else if (this.pan && pointer.id !== this.pan.id) {
            return;
        }
        this.stopPan();
        if (clicked) {
            const fixture = this.fixtureUnderPointer(pointer);
            if (['lift', 'wingLift', 'stockroom', 'ship', 'docks'].includes(fixture)) this.systemScreen.open(fixture);
            else if (fixture === 'build') this.buildScreen.open();
            else if (fixture) {
                this.systemScreen.close(false);
                this.buildScreen.close(false);
                this.upgradeScreen.open(fixture);
            }
            else this.upgradeScreen.close();
        }
    }

    fixtureUnderPointer(pointer) {
        const point = pointerToWorld(this.cameras.main, pointer);
        return this.worldRenderer.pick(point);
    }

    stopPan() {
        this.pan = null;
        this.pinch = null;
        this.touches.clear();
        this.input.setDefaultCursor('grab');
    }

    rememberCameraCenter() {
        const camera = this.cameras.main;
        this.viewCenter = { x: camera.scrollX + camera.width / 2, y: camera.scrollY + camera.height / 2 };
    }
}
