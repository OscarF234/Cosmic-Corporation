import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worldAssets, WORLD_PIXEL_SCALE } from '../src/game/art/worldAssets.js';
import { WorldArt, preloadWorldArt, worldPixel } from '../src/game/rendering/WorldArt.js';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { shipDisplay } from '../src/game/data/spaceship.js';

test('all seven departments and ship systems have real native PNG textures on the same coarse grid', () => {
    const loaded = [];
    preloadWorldArt({ load: { image(key, path) { loaded.push([key, path]); } } });
    assert.equal(WORLD_PIXEL_SCALE, 2); assert.equal(loaded.length, worldAssets.length);
    for (const asset of worldAssets) {
        const png = readFileSync(new URL(`../public/assets/world-v2/${asset.id}.png`, import.meta.url));
        assert.equal(png.subarray(1, 4).toString(), 'PNG');
        assert.equal(png.readUInt32BE(16), asset.width); assert.equal(png.readUInt32BE(20), asset.height);
        assert.ok(loaded.some(([key]) => key === `world-${asset.id}`));
    }
    for (const department of ['fruit', 'meat', 'bakery', 'beverage', 'snack', 'footwear', 'clothing'])
        for (const fixture of ['wall', 'counter', 'feature', 'props']) assert.ok(worldAssets.some(a => a.id === `${department}-${fixture}`));
    for (const id of ['engine', 'nose', 'hull-tile', 'airlock', 'register', 'lift', 'shuttle', 'cockpit', 'cargo', 'locked', 'concourse', 'space'])
        assert.ok(worldAssets.some(a => a.id === id));
});

function artScene() {
    const images = [], textures = new Map();
    const scene = {
        textures: { get(key) {
            assert.ok(worldAssets.some(a => key === `world-${a.id}`));
            if (!textures.has(key)) textures.set(key, { frames: new Map(), setFilter(mode) { assert.equal(mode, 1); },
                has(name) { return this.frames.has(name); }, add(name, source, x, y, width, height) {
                    const asset = worldAssets.find(a => key === `world-${a.id}`);
                    assert.ok(width > 0 && height > 0 && Number.isInteger(width) && Number.isInteger(height));
                    assert.ok(x + width <= asset.width && y + height <= asset.height);
                    this.frames.set(name, { x, y, width, height });
                } });
            return textures.get(key);
        } },
        make: { graphics() { return { fillStyle() { return this; }, fillPoints(points) { assert.ok(points.length > 6); return this; },
            createGeometryMask() { return { destroy() {} }; }, destroy() {} }; } },
        add: {
            image(x, y, key, frame) {
                const image = { x, y, key, frame, setOrigin() { return this; }, setScale(s) { this.scale = s; return this; },
                    setDepth(d) { this.depth = d; return this; }, setAlpha() { return this; }, setTint() { return this; },
                    setMask() { return this; }, setTexture(k) { this.key = k; return this; }, setFlipX() { return this; },
                    setPosition(x, y) { this.x = x; this.y = y; return this; }, setX(x) { this.x = x; return this; },
                    setY(y) { this.y = y; return this; }, destroy() { this.dead = true; } };
                images.push(image); return image;
            },
            tileSprite(x, y, w, h, key) { const sprite = scene.add.image(x, y, key); sprite.setTileScale = sprite.setScale; return sprite; }
        }
    };
    return { scene, images };
}

test('generated sprites stay on the 2-pixel grid through cabin upgrades, walking and fleet switching', () => {
    const { scene, images } = artScene(), art = new WorldArt(scene), simulation = new ShipSimulation();
    simulation.money = 1e9; while (simulation.buildStall()) {} simulation.buyShip(); while (simulation.buildStall()) {}
    for (const ship of [0, 1]) for (let capacity = 0; capacity <= 3; capacity++) {
        simulation.selectShip(ship); art.rebuild(simulation);
        art.beginFrame();
        art.person({ id: ship, walking: true, walkTime: .5, facing: -1 }, 423.5, 829.3, 20);
        art.update(simulation, 2);
        for (const image of images.filter(image => !image.dead)) {
            assert.equal(image.scale, 2); assert.ok(Number.isInteger(image.x / 2)); assert.ok(Number.isInteger(image.y / 2));
        }
        if (capacity < 3) simulation.buyLiftUpgrade('capacity', ship ? 'wing' : 'main');
    }
    assert.equal(art.dynamic.size, 2, 'Only the visible customer and visible shuttle remain');
    art.destroy(); assert.ok(images.every(image => image.dead));
    assert.equal(worldPixel(101.4), 102); assert.equal(worldPixel(100.2), 100);
});

test('Fresh Picks uses separate modules and only purchased counters at existing gameplay addresses', () => {
    const { scene, images } = artScene(), art = new WorldArt(scene), simulation = new ShipSimulation();
    const active = () => images.filter(image => !image.dead);
    art.rebuild(simulation);
    for (const module of ['wall', 'floor', 'strut', 'sign', 'shelf', 'grower', 'counter'])
        assert.ok(active().some(image => image.key === `world-fresh-${module}`));
    assert.ok(!active().some(image => image.key === 'world-fruit-wall'));
    assert.equal(active().filter(image => image.key === 'world-fresh-counter').length, 1);
    simulation.stalls[0].displaysBuilt = 5;
    art.rebuild(simulation);
    const counters = active().filter(image => image.key === 'world-fresh-counter');
    assert.equal(counters.length, 5);
    counters.forEach((image, i) => {
        const display = shipDisplay(0, i);
        assert.equal(image.x, display.x); assert.equal(image.y, display.y);
    });
    assert.ok(!active().some(image => image.key === 'world-hull-tile' && !image.frame), 'Hull texture is used only for isolated service vents');
    // The other shops retain their current PNG composition.
    simulation.money = 1000; simulation.buildStall(); art.rebuild(simulation);
    assert.ok(active().some(image => image.key === 'world-meat-wall'));
    assert.ok(active().some(image => image.key === 'world-meat-counter'));
    art.destroy();
});
