import { Scene, Math as PhaserMath } from "phaser";

import { planets, headquarters, galaxyThemes, RULES } from "./data.js";

import { createPlanetTextures } from "./planetArt.js";

import { preloadProductArt } from "./productArt.js";

import { formatMoney } from "../game/ui/formatNumber.js";
import { orbitPosition, cargoPoint, cargoFlightPoint } from './spaceMotion.js';
import { createDiscoveryOrbits, discoveryMapView, discoveryMapKey, mapPlanetRevealed, relevantMapSystem } from './mapProgression.js';
import { layoutPlanetLabels } from './mapLabels.js';
import { SpaceEffects, TrailHistory } from './spaceEffects.js';
import { DeliveryFeedback } from './deliveryFeedback.js';
import { FEEL, motionReduced, UnlockTracker, UpgradeShakeMeter, shakeCamera, strongerUnlock } from './feelTuning.js';
import { UpgradeUnlockTracker } from './upgradeUnlocks.js';
import './spaceFeel.css';

export function cargoPosition(config, progress) {
    return cargoPoint(config, headquarters, progress);
}

export class CosmicScene extends Scene {
    constructor(simulation, ui, save) {
        super("Cosmic");
        this.simulation = simulation;
        this.ui = ui;
        this.save = save;
    }
    preload() {
        preloadProductArt(this);
    }
    create() {
        createPlanetTextures(this, [ headquarters, ...planets ]);
        this.world = this.add.graphics().setDepth(-5);
        this.feel = new SpaceEffects(this, this.ui.settings);
        this.unlocks = new UnlockTracker(this.simulation);
        this.upgradeShakes = new UpgradeShakeMeter();
        this.upgradeUnlocks = new UpgradeUnlockTracker(this.simulation);
        this.wasReduced = motionReduced(this.ui.settings);
        this.nodes = new Map;
        this.ships = new Map;
        this.shipPool = [];
        this.orbits = createDiscoveryOrbits();
        this.motionSeconds = 0;
        this.mapKey = '';
        this.target = {
            x: 550,
            y: 430,
            zoom: 1
        };
        this.lastClock = Date.now();
        this.lastLabels = 0;
        this.lastLabelPositions = 0;
        this.lastMapCheck = -Infinity;
        this.lastFrame = 0;
        for (const config of [ headquarters, ...planets ]) {
            const image = this.add.image(config.x, config.y, `planet-${config.id}`).setDisplaySize(config.radius * 2.8, config.radius * 2.8).setInteractive({
                useHandCursor: true
            });
            const text = this.add.text(config.x, config.y + config.radius + 24, config.name, {
                fontFamily: "Arial, sans-serif",
                fontSize: "19px",
                fontStyle: "bold",
                color: "#e4eff3",
                resolution: 2
            }).setOrigin(.5, 0);
            const status = this.add.text(config.x, config.y + config.radius + 50, "", {
                fontFamily: "Arial, sans-serif",
                fontSize: "12px",
                color: "#88cabb",
                resolution: 2,
                align: "center"
            }).setOrigin(.5, 0);
            const node = {
                config: config,
                image: image,
                text: text,
                status: status,
                position: {x: config.x, y: config.y},
                scale: image.scaleX
            };
            this.nodes.set(config.id, node);
            if (config.id !== 'earth') node.badge = this.add.text(0, 0, '!', {
                fontFamily: 'Arial, sans-serif', fontSize: '27px', fontStyle: 'bold',
                color: '#ff4356', stroke: '#091322', strokeThickness: 5, resolution: 2
            }).setOrigin(.5).setDepth(15).setVisible(false);
            const visible = config.id === 'earth' || mapPlanetRevealed(this.simulation, config.id);
            image.setVisible(visible);
            text.setVisible(visible);
            status.setVisible(false);
            if (image.input) image.input.enabled = visible;
            image.on("pointerup", (pointer => {
                if (!this.dragged) {
                    this.ui.selectPlanet(config.id === "earth" ? null : config.id);
                    this.pop(node, .04);
                }
            }));
        }
        this.ui.bindScene(this);
        this.deliveries = new DeliveryFeedback(this,this.ui.settings,headquarters);
        this.input.setDefaultCursor("grab");
        this.input.addPointer(1);
        this.input.on("pointerdown", (p => {
            this.drag = {
                x: p.x,
                y: p.y,
                downX: p.x,
                downY: p.y
            };
            this.dragged = false;
        }));
        this.input.on("pointermove", (p => {
            if (!this.drag || !p.isDown) return;
            if (Math.hypot(p.x - this.drag.downX, p.y - this.drag.downY) > 6) this.dragged = true;
            if (this.dragged) {
                this.target.x -= (p.x - this.drag.x) / this.cameras.main.zoom;
                this.target.y -= (p.y - this.drag.y) / this.cameras.main.zoom;
            }
            this.drag.x = p.x;
            this.drag.y = p.y;
        }));
        this.input.on("pointerup", (() => {
            this.drag = null;
        }));
        this.input.on("gameout", (() => {
            this.drag = null;
        }));
        this.input.on("wheel", ((pointer, over, dx, dy) => this.zoom(Math.exp(-dy * .001))));
        this.scale.on("resize", this.fit, this);
        this.fit();
        this.visibility = () => {
            this.step();
            this.save();
        };
        document.addEventListener("visibilitychange", this.visibility);
        this.pagehide = () => {
            this.step();
            this.save();
        };
        window.addEventListener("pagehide", this.pagehide);
        this.autosave = setInterval((() => {
            this.step();
            this.save();
        }), 10000);
        this.events.once("shutdown", (() => {
            clearInterval(this.autosave);
            document.removeEventListener("visibilitychange", this.visibility);
            window.removeEventListener("pagehide", this.pagehide);
            this.scale.off("resize", this.fit, this);
            this.feel.destroy();
            this.deliveries.destroy();
            this.ui.destroy();
        }));
    }
    fit() {
        const {width: width, height: height} = this.scale;
        this.cameras.main.setSize(width, height);
        const density = width / Math.max(1, this.game.canvas.getBoundingClientRect().width);
        this.displayDensity=density;
        this.mapSystem??=relevantMapSystem(this.simulation,this.ui.selectedPlanet);
        const mode=this.ui.settings.mapView==='all'?'all':'system';
        if(mode!==this.mapMode&&mode==='system')this.mapSystem=relevantMapSystem(this.simulation,this.ui.selectedPlanet);
        if(mode!==this.mapMode)for(const ship of this.ships.values())ship.trail?.clear();
        this.mapMode=mode;
        const view = discoveryMapView(this.simulation, this.orbits, width, height, density,{mode,system:this.mapSystem,seconds:this.motionSeconds,selectedId:this.ui.selectedPlanet});
        this.displayOrbits=view.orbits;
        this.mapVisibleKey=view.visible.map(p=>p.id).join(',');
        this.labelTopInset=view.topInset;
        this.labelBottomInset=view.bottomInset;
        this.smallMap = view.small;
        this.orbitalBounds = view.bounds;
        this.baseZoom = view.minZoom;
        this.maxZoom = view.maxZoom;
        this.mapKey = discoveryMapKey(this.simulation);
        this.target.zoom = view.fitZoom;
        this.target.x = view.center.x;
        this.target.y = view.center.y;
        this.cameras.main.setZoom(this.target.zoom);
        this.cameras.main.centerOn(this.target.x, this.target.y);
        this.cacheOrbitLines(view.visible);
    }
    zoom(factor) {
        this.syncMapProgression();
        this.target.zoom = PhaserMath.Clamp(this.target.zoom * factor, this.baseZoom, this.maxZoom);
    }
    syncMapProgression() {
        if((this.ui.settings.mapView==='all'?'all':'system')!==this.mapMode){this.fit();return;}
        const key = discoveryMapKey(this.simulation);
        if (key === this.mapKey) return;
        const { width, height } = this.scale;
        const density = width / Math.max(1, this.game.canvas.getBoundingClientRect().width);
        const selectedSystem=relevantMapSystem(this.simulation,this.ui.selectedPlanet);
        const view = discoveryMapView(this.simulation, this.orbits, width, height, density,{mode:this.mapMode,system:selectedSystem,seconds:this.motionSeconds,selectedId:this.ui.selectedPlanet});
        if (!this.orbitalBounds || selectedSystem!==this.mapSystem || view.visible.map(p=>p.id).join(',')!==this.mapVisibleKey) {
            this.mapSystem=selectedSystem;
            this.fit();
        } else {
            // Later purchases increase zoom range without moving the player's view.
            this.baseZoom = view.minZoom;
            this.maxZoom = view.maxZoom;
            this.target.zoom = PhaserMath.Clamp(this.target.zoom, this.baseZoom, this.maxZoom);
            this.mapKey = key;
        }
    }
    focus(id) {
        if (id && !mapPlanetRevealed(this.simulation, id)) return;
        this.syncMapProgression();
        const node = this.nodes.get(id ?? "earth");
        if (node) {
            if(this.mapMode==='all'){this.pop(node,.04);return;}
            const system=id?relevantMapSystem(this.simulation,id):planets[0].system;
            if (system!==this.mapSystem||id==null) {this.mapSystem=system;this.fit();}
            else {
                const position=orbitPosition(this.orbits.get(id),this.motionSeconds,headquarters);
                if(!this.cameras.main.worldView.contains(position.x,position.y)) {
                    this.target.x=position.x;
                    this.target.y=position.y;
                }
            }
            this.pop(node, .04);
        }
    }
    step() {
        const now = Date.now(), away=Math.max(0,(now-this.lastClock)/1e3),seconds=Math.min(RULES.offlineSeconds,away);
        this.lastClock = Math.max(this.lastClock,now);
        const before = this.simulation.money;
        this.simulation.advance(seconds,{emitEvents:!document.hidden&&seconds<4});
        this.simulation.expireBoosts(away-seconds);
        const events = this.simulation.drainEvents();
        if (!document.hidden && seconds < 4) this.ui.processEvents(events); else if (!document.hidden && seconds > 4) this.ui.notify(`While away: ${formatMoney(this.simulation.money - before)} delivered.`, false);
    }
    pop(node, amount = .06) {
        if (motionReduced(this.ui.settings)) return;
        this.tweens.killTweensOf(node.image);
        node.image.setScale(node.scale * .96);
        this.tweens.add({
            targets: node.image,
            scaleX: node.scale * (1 + amount),
            scaleY: node.scale * (1 + amount),
            duration: 180,
            yoyo: true,
            ease: "Sine.Out",
            onComplete: () => node.image.setScale(node.scale)
        });
    }
    cacheOrbitLines(visible) {
        const tracks=visible.map(p=>this.displayOrbits.get(p.id)).filter(Boolean);
        const rx=Math.max(1,...tracks.map(o=>o.radius))+10,ry=Math.max(1,...tracks.map(o=>o.radius*o.flattening))+10;
        const width=rx*2,height=ry*2,density=Math.min(1,2048/width,1536/height);
        const key='cached-orbits';
        const texture=this.textures.get(key)?.key===key?this.textures.get(key):this.textures.createCanvas(key,2,2);
        texture.setSize(Math.ceil(width*density),Math.ceil(height*density));
        const ctx=texture.context;ctx.clearRect(0,0,texture.width,texture.height);
        ctx.save();ctx.scale(density,density);ctx.translate(rx,ry);
        ctx.strokeStyle=this.mapMode==='all'?'#6388992e':'#63889917';
        ctx.lineWidth=this.mapMode==='all'?1/this.baseZoom:1;
        for(const orbit of tracks){ctx.beginPath();ctx.ellipse(0,0,orbit.radius,orbit.radius*orbit.flattening,0,0,Math.PI*2);ctx.stroke();}
        ctx.restore();texture.refresh();
        if(!this.orbitLines)this.orbitLines=this.add.image(0,0,key).setOrigin(0).setDepth(-3);
        this.orbitLines.setPosition(headquarters.x-rx,headquarters.y-ry).setDisplaySize(width,height);
    }
    ensureBackdrop() {
        const index=this.simulation.galaxy%galaxyThemes.length;
        if(this.backdropIndex===index)return;
        const key=`cached-space-${index}`,theme=galaxyThemes[index];
        if(!this.textures.exists(key)) {
            const texture=this.textures.createCanvas(key,1600,1200),ctx=texture.context;
            ctx.fillStyle='#091322';ctx.fillRect(0,0,1600,1200);
            for(const [x,y,r,color] of [[590,620,480,theme.color],[1050,740,420,theme.secondary]]) {
                const halo=ctx.createRadialGradient(x,y,0,x,y,r);halo.addColorStop(0,`${color}25`);halo.addColorStop(1,`${color}00`);
                ctx.fillStyle=halo;ctx.fillRect(0,0,1600,1200);
            }
            for(let i=0;i<160;i++) {
                ctx.fillStyle=i%9?'#7895b048':'#c1e8e5a6';ctx.beginPath();
                ctx.arc((i*193+37)%1600,(i*113+71)%1200,i%9?1:1.7,0,Math.PI*2);ctx.fill();
            }
            texture.refresh();
        }
        if(!this.backdrop)this.backdrop=this.add.image(-250,-200,key).setOrigin(0).setDepth(-5);
        else this.backdrop.setTexture(key);
        this.backdropIndex=index;
    }
    burst(x, y, color, count = 8) {
        this.feel.burst(x,y,color,count);
    }
    resetFeedback() {
        this.deliveries.clear();this.feel.clear();this.unlocks.reset(this.simulation);
        this.upgradeShakes.reset();
        this.upgradeUnlocks.reset(this.simulation);
        this.cameras.main.shakeEffect.reset();
        for(const node of this.nodes.values()) {
            this.tweens.killTweensOf(node.image);node.image.setScale(node.scale);
        }
    }
    previewShake() {
        if (motionReduced(this.ui.settings) || this.ui.settings.shake === false) return false;
        this.cameras.main.shakeEffect.reset();
        return shakeCamera(this, this.ui.settings, 'planet');
    }
    receive(events) {
        if(events.some(e=>e.kind==='prestige')) {
            this.resetFeedback();
        }
        const feedback=events.filter(event=>this.unlocks.accept(event));
        this.deliveries.receive(events);
        // One strongest shake per event batch; bulk upgrades never stack shakes.
        const upgradeOptions=events.some(event=>['upgrade','department','planet'].includes(event.kind))
            ?this.upgradeUnlocks.collect(this.simulation):[];
        let celebration=upgradeOptions.length?'product':null;
        const upgraded=new Set();
        for (const event of feedback) {
            const node = this.nodes.get(event.planetId);
            if(!node)continue;
            const upgradeMilestone=this.upgradeShakes.accept(event);
            const shakeKind=['product','department','planet'].includes(event.kind)?event.kind:
                upgradeMilestone?'upgrade':null;
            celebration=strongerUnlock(celebration,shakeKind);
            if(event.kind==='product'||event.kind==='planet') {
                if(!motionReduced(this.ui.settings)) {
                    this.tweens.killTweensOf(node.image);
                    node.image.setScale(node.scale*(event.kind==='planet'?.7:.94));
                    this.tweens.add({targets:node.image,scaleX:node.scale,scaleY:node.scale,
                        duration:FEEL[event.kind].reveal,ease:'Back.Out'});
                }
                this.feel.celebrate(node,event.kind);
            } else if ([ "department", "upgrade", "breakthrough" ].includes(event.kind)&&!upgraded.has(event.planetId)) {
                upgraded.add(event.planetId);
                this.pop(node,event.kind==='upgrade'?.04:.1);
                this.burst(node.position.x,node.position.y,parseInt(node.config.accent.slice(1),16),event.kind==='upgrade'?3:12);
            }
            if(event.kind==='resourceDelivery')this.burst(node.position.x,node.position.y,0x70dcff,4);
            if(event.kind==='planetDemand'){this.pop(node,.07);this.burst(node.position.x,node.position.y,0x8dffd4,8);}
            if (event.kind === "departure") this.burst(node.position.x, node.position.y, 7657681, 3);
        }
        if(celebration&&!(this.dragged&&this.drag))shakeCamera(this,this.ui.settings,celebration);
        return feedback;
    }
    update(time) {
        this.step();
        if(time-this.lastMapCheck>=250){this.lastMapCheck=time;this.syncMapProgression();}
        const now = this.simulation.elapsed + this.simulation.fraction;
        const frameSeconds = Math.max(0, (time - this.lastFrame) / 1e3);
        const dt = Math.min(.1, frameSeconds);
        this.lastFrame = time;
        if(!motionReduced(this.ui.settings))this.motionSeconds += Math.min(.25,frameSeconds);
        const c = this.cameras.main, mix = 1 - Math.exp(-10 * dt);
        const reduced=motionReduced(this.ui.settings);
        if(reduced&&!this.wasReduced) {
            for(const node of this.nodes.values()) {
                this.tweens.killTweensOf(node.image);node.image.setScale(node.scale);
            }
        }
        this.wasReduced=reduced;
        if(reduced||this.ui.settings.shake===false||this.dragged&&this.drag)c.shakeEffect.reset();
        c.setZoom(PhaserMath.Linear(c.zoom, this.target.zoom, mix));
        this.target.x = PhaserMath.Clamp(this.target.x, this.orbitalBounds.x, this.orbitalBounds.x + this.orbitalBounds.width);
        this.target.y = PhaserMath.Clamp(this.target.y, this.orbitalBounds.y, this.orbitalBounds.y + this.orbitalBounds.height);
        c.centerOn(PhaserMath.Linear(c.midPoint.x, this.target.x, mix), PhaserMath.Linear(c.midPoint.y, this.target.y, mix));
        const g = this.world;
        g.clear();
        this.ensureBackdrop();
        for (const config of planets) {
            const node = this.nodes.get(config.id), visible = (this.mapMode==='all'||config.system===this.mapSystem)&&mapPlanetRevealed(this.simulation, config.id), owned = this.simulation.planets[config.id].owned;
            node.image.setVisible(visible);
            node.badge?.setVisible(visible && !!this.ui.attention?.planets[config.id]?.any);
            if (node.image.input) node.image.input.enabled = visible;
            node.text.setVisible(visible);
            node.status.setVisible(false);
            if (!visible) continue;
            const orbit = this.displayOrbits.get(config.id);
            const position = orbitPosition(orbit, this.motionSeconds, headquarters);
            node.position = position;
            node.image.setPosition(position.x, position.y);
            node.badge?.setPosition(position.x + config.radius * .85, position.y - config.radius * .85);
            node.badge?.setScale(1.25 / c.zoom);
            node.image.setAlpha(owned ? 1 : .3);
            node.text.setAlpha(owned ? 1 : .65);
            if (owned) {
                g.lineStyle(1, parseInt(config.accent.slice(1), 16), .16);
                g.beginPath();
                g.moveTo(position.x, position.y);
                g.lineTo(headquarters.x, headquarters.y);
                g.strokePath();
            }
            if (this.ui.selectedPlanet === config.id) {
                g.lineStyle(2, parseInt(config.accent.slice(1), 16), .65);
                g.strokeEllipse(position.x, position.y, config.radius * 2 + 22, config.radius * 2 + 22);
            }
            if (owned) {
                const pulse = reduced ? 1 : .6 + .4 * Math.sin(now * 2 + config.x);
                g.fillStyle(9102011, pulse).fillCircle(position.x + config.radius * .75, position.y - config.radius * .6, 4);
            }
        }
        if(time-this.lastLabelPositions>=100||this.dragged&&this.drag){this.lastLabelPositions=time;this.placeLabels(c);}
        this.nodes.get('earth').status.setVisible(false);
        this.feel.beginFrame(this.nodes,this.motionSeconds,c.zoom);
        const alive = new Set,drawnRoutes=new Set;
        for (const batch of this.simulation.logistics.ships) {
            const node = this.nodes.get(batch.source),destination=this.nodes.get(batch.destination);
            if(!node||!destination||(!node.image.visible&&!destination.image.visible))continue;
            const sourcePoint=batch.source==='earth'?headquarters:node.position;
            const targetPoint=batch.destination==='earth'?headquarters:destination.position;
            const p = cargoFlightPoint(sourcePoint,targetPoint,batch,now);
            const tint=batch.mode==='supply'?0x70dcff:0x8dffd4;
            const routeKey=`${batch.source}:${batch.destination}:${batch.mode}`;
            if(!drawnRoutes.has(routeKey)&&node.image.visible&&destination.image.visible){drawnRoutes.add(routeKey);g.lineStyle(1/c.zoom,tint,.2);g.beginPath();g.moveTo(sourcePoint.x,sourcePoint.y);g.lineTo(targetPoint.x,targetPoint.y);g.strokePath();}
            if (!p) continue;
            if (alive.size >= this.feel.shipLimit) continue;
            alive.add(batch.id);
            let ship = this.ships.get(batch.id);
            if (!ship) {
                ship = this.shipPool.pop() ?? this.add.image(0, 0, "cargo-ship").setDepth(10);
                ship.trail ??= new TrailHistory();
                ship.trail.clear();
                ship.setVisible(true);
                this.ships.set(batch.id, ship);
            }
            // Don't leave a trail crossing the ship when it turns around at HQ.
            if (ship.flightState !== batch.state) ship.trail.clear();
            ship.flightState = batch.state;
            ship.setPosition(p.x, p.y).setRotation(p.angle);
            ship.setTint(batch.mode==='supply'?0x80dfff:0xffffff);
            const size=Math.max(43,22/c.zoom);
            ship.setDisplaySize(size,size*25/43);
            this.feel.drawShip(ship,this.motionSeconds,c.zoom);
        }
        for (const [id, ship] of this.ships) if (!alive.has(id)) {
            ship.setVisible(false);
            ship.trail.clear();
            this.shipPool.push(ship);
            this.ships.delete(id);
        }
        this.feel.update(dt,c.zoom);
        const density=this.displayDensity;
        this.deliveries.update(dt,c,density);
        this.ui.updateProduction?.();
        if (time - this.lastLabels > 250) {
            this.lastLabels = time;
            this.ui.update(false);
        }
    }
    placeLabels(camera) {
        const density=this.displayDensity;
        const width=this.scale.width/density,height=this.scale.height/density;
        const items=[];
        for(const [id,node] of this.nodes) {
            node.text.setVisible(false);
            if(!node.image.visible)continue;
            const selected=id===this.ui.selectedPlanet,fontSize=this.mapMode==='all'?(width<1400?12:14):selected||id==='earth'?15:14;
            node.text.setScale(fontSize/19*density/camera.zoom);
            items.push({id,priority:selected?100:id==='earth'?90:this.simulation.planets[id]?.owned?60:30,
                x:(node.position.x-camera.midPoint.x)*camera.zoom/density+width/2,
                y:(node.position.y-camera.midPoint.y)*camera.zoom/density+height/2,
                radius:node.config.radius*1.4*camera.zoom/density,
                width:(node.text.width??node.config.name.length*11)*fontSize/19,height:fontSize*1.25});
        }
        const labels=layoutPlanetLabels(items,{width,height:height-(this.labelBottomInset??64),topInset:this.labelTopInset});
        for(const [id,box] of labels) {
            const text=this.nodes.get(id).text;
            text.setPosition(camera.midPoint.x+(box.x+box.width/2-width/2)*density/camera.zoom,
                camera.midPoint.y+(box.y-height/2)*density/camera.zoom).setVisible(true);
        }
    }
}
