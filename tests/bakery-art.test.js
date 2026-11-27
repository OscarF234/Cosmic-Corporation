import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GoldenCrustArt, bakeryAssets, preloadBakeryArt } from '../src/game/rendering/GoldenCrustArt.js';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { shipDeck } from '../src/game/data/spaceship.js';

test('the generated bakery PNGs have exact native world-pixel dimensions and load as textures', () => {
    const loaded = [];
    preloadBakeryArt({ load: { image(key, url) { loaded.push([key, url]); } } });
    for (const asset of bakeryAssets) {
        const png = readFileSync(new URL(`../public/assets/shops/golden-crust/${asset.id}.png`, import.meta.url));
        assert.equal(png.subarray(1, 4).toString(), 'PNG');
        assert.equal(png.readUInt32BE(16), asset.width); assert.equal(png.readUInt32BE(20), asset.height);
        assert.ok(loaded.some(([key, path]) => key === `bakery-${asset.id}` && path.endsWith(`${asset.id}.png`)));
    }
    const prompts = JSON.parse(readFileSync(new URL('../public/assets/shops/golden-crust/prompts.json', import.meta.url)));
    assert.equal(prompts.tool, 'built-in image_gen.imagegen'); assert.equal(prompts.assets.length, 5);
});

test('bakery PNG sprites stay unscaled, inside the room, behind customers and leave on fleet switching', () => {
    const images = [], filters = [];
    const scene = { textures: { get(key) { return { setFilter(mode) { filters.push([key, mode]); } }; } }, add: {
        image(x, y, key) {
            const asset = bakeryAssets.find(a => `bakery-${a.id}` === key);
            const image = { x, y, key, width: asset.width, height: asset.height, scaleX: 1, scaleY: 1,
                setOrigin() { return this; }, setDepth(depth) { this.depth = depth; return this; },
                setAlpha() { return this; }, setTint() { return this; }, destroy() { this.destroyed = true; } };
            images.push(image); return image;
        }
    } };
    const ship = new ShipSimulation(); ship.money = 1e9;
    const art = new GoldenCrustArt(scene); art.rebuild(ship); assert.equal(images.length, 0);
    ship.buildStall(); ship.buildStall(); art.rebuild(ship);
    const room = shipDeck(2);
    assert.equal(images.filter(i => i.key === 'bakery-counter').length, 5);
    for (const image of images) {
        assert.equal(image.scaleX, 1); assert.equal(image.scaleY, 1);
        assert.ok(Number.isInteger(image.x) && Number.isInteger(image.y));
        assert.ok(image.x >= room.x && image.x + image.width <= room.x + room.width);
        assert.ok(image.y >= room.y && image.y + image.height <= room.walkY);
        assert.ok(image.depth < 20, 'Customers render at depth 20 or higher');
    }
    assert.ok(filters.every(([, mode]) => mode === 1));
    ship.selectedShip = 1; art.rebuild(ship);
    assert.equal(art.sprites.length, 0); assert.ok(images.every(image => image.destroyed));
});
