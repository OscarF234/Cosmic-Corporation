import { clothing } from '../src/game/data/clothing.js';
import { footwear } from '../src/game/data/footwear.js';
import { snacks } from '../src/game/data/snacks.js';
import { beverages } from '../src/game/data/beverages.js';
import { bakery } from '../src/game/data/bakery.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fruits } from '../src/game/data/products.js';
import { meats } from '../src/game/data/meats.js';
import { productPixels, pixelProductIcon } from '../src/game/art/productPixels.js';
import { fruitIcon } from '../src/game/ui/fruitIcons.js';
import { meatIcon } from '../src/game/ui/meatIcons.js';
import { cartoonProductIcon } from '../src/game/art/cartoonProducts.js';

test('all 350 products have distinct, transparent, bounded pixel artwork', () => {
    const products = [...fruits, ...meats, ...bakery, ...beverages, ...snacks, ...footwear, ...clothing];
    assert.equal(products.length, 350);
    const signatures = new Set();
    for (const product of products) {
        const pixels = productPixels(product);
        assert.equal(pixels.length, 32 * 32, product.name);
        assert.ok(Object.isFrozen(pixels));
        assert.ok(pixels.every(color => color === null || /^#[0-9a-f]{6}$/i.test(color)), product.name);
        const painted = pixels.filter(Boolean).length;
        assert.ok(painted > 60 && painted < 900, `${product.name} must have recognizable art and transparent space`);
        for (const index of [0, 31, 992, 1023]) assert.equal(pixels[index], null, `${product.name} has no decorative background`);
        signatures.add(JSON.stringify(pixels));
    }
    assert.equal(signatures.size, 350, 'No product should fall back to an identical placeholder');
});

test('product portraits contain only crisp integer pixel runs, without baked-in text', () => {
    for (const product of [...fruits, ...meats, ...bakery, ...beverages, ...snacks, ...footwear, ...clothing]) {
        const svg = decodeURIComponent(pixelProductIcon(product).split(',')[1]);
        assert.match(svg, /viewBox="0 0 32 32"/);
        assert.match(svg, /shape-rendering="crispEdges"/);
        assert.doesNotMatch(svg, /<(text|path|circle|ellipse|image|filter|linearGradient|radialGradient)\b/);
        const rectangles = [...svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="1"/g)];
        assert.ok(rectangles.length > 20, product.name);
        for (const [, x, y, width] of rectangles) assert.ok(Number(x) + Number(width) <= 32 && Number(y) < 32);
    }
});

test('active fruit, meat and upgrade UI entry points share the new smooth collection', () => {
    for (const product of fruits) assert.equal(fruitIcon(product), cartoonProductIcon(product));
    for (const product of meats) {
        assert.equal(meatIcon(product), cartoonProductIcon(product));
        assert.equal(fruitIcon(product), meatIcon(product));
    }
});
