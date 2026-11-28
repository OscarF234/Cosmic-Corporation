import { Scene, Math as PhaserMath } from "phaser";

import { planets, headquarters, galaxyThemes } from "./data.js";

import { createPlanetTextures } from "./planetArt.js";

import { preloadProductArt } from "./productArt.js";

import { formatMoney } from "../game/ui/formatNumber.js";

const ease = t => t * t * (3 - 2 * t);

export function cargoPosition(config, progress) {
    const t = Math.max(0, Math.min(1, progress)), at = ease(t);
    const bend = Math.sin(Math.PI * at) * 35;
    return {
        x: config.x + (headquarters.x - config.x) * at,
        y: config.y + (headquarters.y - config.y) * at - bend,
        angle: Math.atan2(headquarters.y - config.y - Math.cos(Math.PI * at) * 70, headquarters.x - config.x)
    };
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
        this.effects = this.add.graphics().setDepth(15);
        this.nodes = new Map;
        this.ships = new Map;
        this.particles = [];
        this.pool = [];
        this.floats = [];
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
            this.ui.destroy();
        }));
    }
    fit() {
        const {width: width, height: height} = this.scale;
        this.cameras.main.setSize(width, height);
        this.compact = width < 1500 && height < 900;
        this.target.y = this.compact ? 570 : 430;
        this.baseZoom = Math.min(width / 1120, (height - 100) / 900);
 // Reserve space for map controls.
                this.target.zoom = Math.max(.65, Math.min(2.2, this.baseZoom));
        this.cameras.main.setZoom(this.target.zoom);
        this.cameras.main.centerOn(this.target.x, this.target.y);
    }
    zoom(factor) {
        this.target.zoom = PhaserMath.Clamp(this.target.zoom * factor, .45, 3.2);
    }
    focus(id) {
        const node = this.nodes.get(id ?? "earth");
        if (node) {
            this.target.x = 550;
            this.target.y = this.compact ? 570 : 430;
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
        if (this.ui.settings.intensity === "reduced") return;
        const limit = this.ui.settings.intensity === "high" ? 64 : 32;
        for (let i = 0; i < count && this.particles.length < limit; i++) {
            const p = this.pool.pop() ?? {}, a = i / count * Math.PI * 2;
            Object.assign(p, {
                x: x,
                y: y,
                vx: Math.cos(a) * 32,
                vy: Math.sin(a) * 32,
                age: 0,
                life: .65,
                color: color
            });
            this.particles.push(p);
        }
    }
    floating(x, y, text, color = "#a9f0ca") {
        if (this.floats.length >= 5) return;
        const label = this.add.text(x, y, text, {
            fontFamily: "Arial, sans-serif",
            fontSize: "15px",
            fontStyle: "bold",
            color: color,
            stroke: "#0b1a2b",
            strokeThickness: 4,
            resolution: 2
        }).setOrigin(.5).setDepth(25);
        const item = {
            label: label,
            life: 1.4
        };
        this.floats.push(item);
        if (this.ui.settings.intensity !== "reduced") this.tweens.add({
            targets: label,
            y: y - 28,
            alpha: 0,
            duration: 1400,
            ease: "Sine.Out"
        });
    }
    receive(events) {
        const receipts = new Map;
        for (const event of events) {
            const node = this.nodes.get(event.planetId);
            if (event.kind === "delivery") receipts.set(event.planetId, (receipts.get(event.planetId) ?? 0) + event.value);
            if (node && [ "product", "planet", "department", "upgrade" ].includes(event.kind)) {
                this.pop(node, event.kind === "upgrade" ? .04 : .12);
                this.burst(node.config.x, node.config.y, parseInt(node.config.accent.slice(1), 16), event.kind === "upgrade" ? 3 : 14);
            }
            if (node && event.kind === "departure") this.burst(node.config.x, node.config.y, 7657681, 3);
        }
        for (const [id, value] of receipts) {
            const node = this.nodes.get(id);
            if (node.config.system !== this.ui.system) continue;
            this.floating(node.config.x, node.config.y - node.config.radius - 28, `+${formatMoney(value)} delivered`);
            this.pop(node, .025);
            this.burst(headquarters.x, headquarters.y, 9103828, 4);
        }
    }
    update(time) {
        this.step();
        const now = this.simulation.elapsed + this.simulation.fraction;
        const dt = Math.min(.05, Math.max(0, (time - this.lastFrame) / 1e3));
        this.lastFrame = time;
        const c = this.cameras.main, mix = 1 - Math.exp(-10 * dt);
        c.setZoom(PhaserMath.Linear(c.zoom, this.target.zoom, mix));
        this.target.x = PhaserMath.Clamp(this.target.x, 150, 950);
        this.target.y = PhaserMath.Clamp(this.target.y, 100, 700);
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
            g.fillStyle(i % 9 ? 7902128 : 12708069, i % 9 ? .28 : .65).fillCircle(x, y, i % 9 ? 1 : 1.7);
        }
        for (const config of planets) {
            const node = this.nodes.get(config.id), visible = config.system === this.ui.system, owned = this.simulation.planets[config.id].owned;
            node.image.setVisible(visible);
            node.text.setVisible(visible);
            node.status.setVisible(visible);
            if (!visible) continue;
            node.image.setAlpha(owned ? 1 : .3);
            node.text.setAlpha(owned ? 1 : .65);
            if (owned) {
                g.lineStyle(1, parseInt(config.accent.slice(1), 16), .16);
                g.beginPath();
                g.moveTo(config.x, config.y);
                g.lineTo(headquarters.x, headquarters.y);
                g.strokePath();
            }
            if (this.ui.selectedPlanet === config.id) {
                g.lineStyle(2, parseInt(config.accent.slice(1), 16), .65);
                g.strokeEllipse(config.x, config.y, config.radius * 2 + 22, config.radius * 2 + 22);
            }
            if (owned) {
                const pulse = this.ui.settings.intensity === "reduced" ? 1 : .6 + .4 * Math.sin(now * 2 + config.x);
                g.fillStyle(9102011, pulse).fillCircle(config.x + config.radius * .75, config.y - config.radius * .6, 4);
            }
        }
        for (const node of this.nodes.values()) {
            const scale = Math.max(1, 1.5 / c.zoom);
            node.text.setScale(scale);
            node.status.setScale(scale);
            node.text.setY(node.config.y + node.config.radius + 18 / c.zoom);
            node.status.setY(node.text.y + 34 * scale);
        }
        this.effects.clear();
        const alive = new Set;
        for (const batch of this.simulation.cargo) {
            if (planets.find((p => p.id === batch.planetId)).system !== this.ui.system) continue;
            alive.add(batch.id);
            let ship = this.ships.get(batch.id);
            if (!ship) {
                ship = this.add.image(0, 0, "cargo-ship").setDisplaySize(37, 21).setDepth(10);
                this.ships.set(batch.id, ship);
            }
            const config = this.nodes.get(batch.planetId).config, t = (now - batch.departedAt) / (batch.arrivesAt - batch.departedAt), p = cargoPosition(config, t);
            ship.setPosition(p.x, p.y).setRotation(p.angle);
            if (this.ui.settings.intensity !== "reduced") {
                const tail = cargoPosition(config, Math.max(0, t - .035));
                this.effects.lineStyle(3, 6543833, .15);
                this.effects.beginPath();
                this.effects.moveTo(tail.x, tail.y);
                this.effects.lineTo(p.x, p.y);
                this.effects.strokePath();
                this.effects.fillStyle(8186329, .4).fillCircle(p.x - Math.cos(p.angle) * 15, p.y - Math.sin(p.angle) * 15, 4);
            }
        }
        for (const [id, ship] of this.ships) if (!alive.has(id)) {
            ship.destroy();
            this.ships.delete(id);
        }
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.age += dt;
            if (p.age >= p.life || this.ui.settings.intensity === "reduced") {
                this.particles.splice(i, 1);
                this.pool.push(p);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            this.effects.fillStyle(p.color, 1 - p.age / p.life).fillRect(p.x, p.y, 3, 3);
        }
        for (let i = this.floats.length - 1; i >= 0; i--) {
            const f = this.floats[i];
            f.life -= dt;
            if (f.life <= 0) {
                f.label.destroy();
                this.floats.splice(i, 1);
            }
        }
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
