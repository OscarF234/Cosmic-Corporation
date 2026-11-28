import { Scene, Math as PhaserMath } from "phaser";

import { planets, headquarters, galaxyThemes } from "./data.js";

import { createPlanetTextures } from "./planetArt.js";

import { preloadProductArt } from "./productArt.js";

import { formatMoney } from "../game/ui/formatNumber.js";
import { createOrbits, orbitPosition, orbitBounds, cargoPoint } from './spaceMotion.js';
import { SpaceEffects, TrailHistory } from './spaceEffects.js';
import { DeliveryFeedback } from './deliveryFeedback.js';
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
        this.nodes = new Map;
        this.ships = new Map;
        this.shipPool = [];
        this.orbits = createOrbits(planets, headquarters);
        this.motionSeconds = 0;
        this.orbitalBounds = orbitBounds(planets, this.orbits, headquarters);
        this.target = {
            x: 550,
            y: 430,
            zoom: 1
        };
        this.lastClock = Date.now();
        this.lastLabels = 0;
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
            image.on("pointerup", (pointer => {
                if (!this.dragged) {
                    this.ui.selectPlanet(config.id === "earth" ? null : config.id);
                    this.pop(node, .04);
                }
            }));
        }
        this.ui.bindScene(this);
        this.deliveries = new DeliveryFeedback(this,this.ui.settings,headquarters,new Map(planets.map(p=>[p.id,p.name])));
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
        this.backgroundTimer = setInterval((() => {
            if (document.hidden) {
                this.step();
                this.save();
            }
        }), 3e3);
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
        }), 3e3);
        this.events.once("shutdown", (() => {
            clearInterval(this.autosave);
            clearInterval(this.backgroundTimer);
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
        this.smallMap = width / density < 700;
        // Reserve screen pixels for the heading, labels and bottom map controls.
        this.baseZoom = Math.max(.18,Math.min((width - 50 * density) / this.orbitalBounds.width,
            (height - (this.smallMap ? 115 : 215) * density) / this.orbitalBounds.height));
        this.target.zoom = Math.max(.18, Math.min(2.2, this.baseZoom));
        this.target.x = headquarters.x;
        this.target.y = headquarters.y;
        this.cameras.main.setZoom(this.target.zoom);
        this.cameras.main.centerOn(this.target.x, this.target.y);
    }
    zoom(factor) {
        this.target.zoom = PhaserMath.Clamp(this.target.zoom * factor, Math.min(.45, this.baseZoom), 3.2);
    }
    focus(id) {
        const node = this.nodes.get(id ?? "earth");
        if (node) {
            if (id == null) this.fit();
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
        const now = Date.now(), seconds = Math.max(0, Math.min(8 * 3600, (now - this.lastClock) / 1e3));
        this.lastClock = now;
        const before = this.simulation.money;
        this.simulation.advance(seconds);
        const events = this.simulation.drainEvents();
        if (!document.hidden && seconds < 4) this.ui.processEvents(events); else if (!document.hidden && seconds > 4) this.ui.notify(`While away: ${formatMoney(this.simulation.money - before)} delivered.`, false);
    }
    pop(node, amount = .06) {
        if (this.ui.settings.intensity === "reduced") return;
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
    burst(x, y, color, count = 8) {
        this.feel.burst(x,y,color,count);
    }
    receive(events) {
        if(events.some(e=>e.kind==='prestige'))this.deliveries.clear();
        this.deliveries.receive(events);
        for (const event of events) {
            const node = this.nodes.get(event.planetId);
            if (node && [ "product", "planet", "department", "upgrade" ].includes(event.kind)) {
                this.pop(node, event.kind === "upgrade" ? .04 : .12);
                this.burst(node.position.x, node.position.y, parseInt(node.config.accent.slice(1), 16), event.kind === "upgrade" ? 3 : 14);
            }
            if (node && event.kind === "departure" && node.config.system === this.ui.system) this.burst(node.position.x, node.position.y, 7657681, 3);
        }
    }
    update(time) {
        this.step();
        const now = this.simulation.elapsed + this.simulation.fraction;
        const frameSeconds = Math.max(0, (time - this.lastFrame) / 1e3);
        const dt = Math.min(.1, frameSeconds);
        this.lastFrame = time;
        this.motionSeconds += Math.min(.25,frameSeconds);
        const c = this.cameras.main, mix = 1 - Math.exp(-10 * dt);
        c.setZoom(PhaserMath.Linear(c.zoom, this.target.zoom, mix));
        this.target.x = PhaserMath.Clamp(this.target.x, this.orbitalBounds.x, this.orbitalBounds.x + this.orbitalBounds.width);
        this.target.y = PhaserMath.Clamp(this.target.y, this.orbitalBounds.y, this.orbitalBounds.y + this.orbitalBounds.height);
        c.centerOn(PhaserMath.Linear(c.midPoint.x, this.target.x, mix), PhaserMath.Linear(c.midPoint.y, this.target.y, mix));
        const g = this.world;
        g.clear();
        const theme = galaxyThemes[this.simulation.galaxy % galaxyThemes.length];
        g.fillStyle(594722).fillRect(-1800, -1400, 4800, 3600);
        // Restrained nebula bands and seeded stars: no enormous background artwork.
                const backdropKey = `space-${this.simulation.galaxy % galaxyThemes.length}`;
        if (!this.textures.exists(backdropKey)) {
            const texture = this.textures.createCanvas(backdropKey, 1200, 1e3), ctx = texture.context;
            for (const [x, y, r, color] of [ [ 340, 420, 480, theme.color ], [ 800, 540, 420, theme.secondary ] ]) {
                const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
                halo.addColorStop(0, `${color}25`);
                halo.addColorStop(1, `${color}00`);
                ctx.fillStyle = halo;
                ctx.fillRect(0, 0, 1200, 1e3);
            }
            texture.refresh();
        }
        if (!this.backdrop) this.backdrop = this.add.image(550, 390, backdropKey).setDepth(-4.5).setDisplaySize(1800, 1500); else this.backdrop.setTexture(backdropKey);
        for (let i = 0; i < 160; i++) {
            const x = (i * 193 + 37) % 1600 - 250, y = (i * 113 + 71) % 1200 - 200;
            const twinkle=this.ui.settings.intensity==='reduced'?1:.85+.15*Math.sin(this.motionSeconds*.4+i);
            g.fillStyle(i % 9 ? 7902128 : 12708069, (i % 9 ? .28 : .65)*twinkle).fillCircle(x, y, i % 9 ? 1 : 1.7);
        }
        for (const config of planets) {
            const node = this.nodes.get(config.id), visible = config.system === this.ui.system, owned = this.simulation.planets[config.id].owned;
            node.image.setVisible(visible);
            node.text.setVisible(visible);
            node.status.setVisible(visible && !this.smallMap);
            if (!visible) continue;
            const orbit = this.orbits.get(config.id);
            const position = orbitPosition(orbit, this.motionSeconds, headquarters);
            node.position = position;
            node.image.setPosition(position.x, position.y);
            g.lineStyle(1, 0x638899, .09);
            g.strokeEllipse(headquarters.x, headquarters.y, orbit.radius * 2, orbit.radius * orbit.flattening * 2);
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
                const pulse = this.ui.settings.intensity === "reduced" ? 1 : .6 + .4 * Math.sin(now * 2 + config.x);
                g.fillStyle(9102011, pulse).fillCircle(position.x + config.radius * .75, position.y - config.radius * .6, 4);
            }
        }
        for (const node of this.nodes.values()) {
            const scale = Math.max(1, (this.smallMap ? 1.1 : 1.5) / c.zoom);
            node.text.setScale(scale);
            node.status.setScale(scale);
            const above = node.config.id !== 'earth' && node.position.y < headquarters.y - 20;
            const labelY = above
                ? node.position.y - node.config.radius - (node.status.visible ? 70 : 40) * scale
                : node.position.y + node.config.radius + 18 / c.zoom;
            node.text.setPosition(node.position.x, labelY);
            node.status.setPosition(node.position.x, node.text.y + 34 * scale);
        }
        this.nodes.get('earth').status.setVisible(!this.smallMap);
        this.feel.beginFrame(this.nodes,this.motionSeconds,c.zoom);
        const alive = new Set;
        for (const batch of this.simulation.cargo) {
            if (planets.find((p => p.id === batch.planetId)).system !== this.ui.system) continue;
            if (alive.size >= this.feel.shipLimit) break;
            alive.add(batch.id);
            let ship = this.ships.get(batch.id);
            if (!ship) {
                ship = this.shipPool.pop() ?? this.add.image(0, 0, "cargo-ship").setDepth(10);
                ship.trail ??= new TrailHistory();
                ship.trail.clear();
                ship.setVisible(true);
                this.ships.set(batch.id, ship);
            }
            const config = this.nodes.get(batch.planetId).position, t = (now - batch.departedAt) / (batch.arrivesAt - batch.departedAt), p = cargoPosition(config, t);
            ship.setPosition(p.x, p.y).setRotation(p.angle);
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
        const density=this.scale.width/Math.max(1,this.game.canvas.getBoundingClientRect().width);
        this.deliveries.update(dt,c,density);
        if (time - this.lastLabels > 250) {
            this.lastLabels = time;
            this.ui.update();
            const rate = n => n < 1e3 ? `$${n.toFixed(1)}` : formatMoney(n);
            this.nodes.get("earth").status.setText(`CORPORATE HEADQUARTERS\n${rate(this.simulation.deliveredRate())}/s delivered`);
            for (const config of planets) {
                const node = this.nodes.get(config.id), owned = this.simulation.planets[config.id].owned;
                node.status.setColor(owned ? "#8bd9c0" : "#a1aec6");
                node.status.setText(owned ? `${rate(this.simulation.report(config.id).deliveredRate)}/s delivered` : this.simulation.canAccess(config.id) ? `ESTABLISH / ${formatMoney(config.cost)}` : "CURVATURE REQUIRED");
            }
        }
    }
}
