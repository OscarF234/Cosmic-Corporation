import { createFleetScreen } from '../src/game/ui/fleetScreen.js';
import { readFileSync } from 'node:fs';
import { ShipSimulation } from '../src/game/simulation/ShipSimulation.js';
import { createShipSystemsScreen } from '../src/game/ui/shipSystemsScreen.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createUpgradeScreen } from '../src/game/ui/upgradeScreen.js';
import { createBuildScreen } from '../src/game/ui/buildScreen.js';
import { fixtureAt, pointerToWorld, isFixtureClick } from '../src/game/ui/fixtureInteractions.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { fruits, MAX_PRODUCT_LEVEL } from '../src/game/data/products.js';
import { meats } from '../src/game/data/meats.js';
import { fruitIcon } from '../src/game/ui/fruitIcons.js';
import { formatMoney, formatMultiplier } from '../src/game/ui/formatNumber.js';

const layout = createWarehouseLayout(site.warehouse.width, site.warehouse.height);

test('stand, counter, and cashier clicks select their own upgrade screens', () => {
    assert.equal(fixtureAt(layout, { x: layout.shelf.x + 15, y: layout.shelf.y + 30 }), 'apple');
    assert.equal(fixtureAt(layout, layout.checkoutStations[0].cashier), 'cashier');
    assert.equal(fixtureAt(layout, { x: layout.cashiers[0].x + 10, y: layout.cashiers[0].y + 45 }), 'cashier');
    assert.equal(fixtureAt(layout, { x: 400, y: 100 }), null);
});

test('fixture selection uses the current camera position and zoom', () => {
    const camera = { x: 100, y: 50, width: 800, height: 600, scrollX: 200, scrollY: 300, zoom: 2 };
    assert.deepEqual(pointerToWorld(camera, { x: 500, y: 350 }), { x: 600, y: 600 });
    assert.deepEqual(pointerToWorld(camera, { x: 100, y: 50 }), { x: 400, y: 450 });
    for (const zoom of [0.75, 1.5, 4]) {
        camera.zoom = zoom;
        camera.scrollX = 350;
        camera.scrollY = 200;
        const target = { x: site.warehouse.x + layout.shelf.x + 10, y: site.warehouse.y + layout.shelf.y + 30 };
        const pointer = { x: camera.x + camera.width / 2 + (target.x - camera.scrollX - camera.width / 2) * zoom,
            y: camera.y + camera.height / 2 + (target.y - camera.scrollY - camera.height / 2) * zoom };
        const world = pointerToWorld(camera, pointer);
        assert.equal(fixtureAt(layout, { x: world.x - site.warehouse.x, y: world.y - site.warehouse.y }), 'apple');
    }
});

test('dragging, pinching, and releasing another pointer cannot become fixture clicks', () => {
    const gesture = { id: 1, downX: 100, downY: 200, dragged: false };
    assert.ok(isFixtureClick(gesture, { id: 1, x: 102, y: 202 }));
    assert.equal(isFixtureClick(gesture, { id: 1, x: 120, y: 200 }), false);
    assert.equal(isFixtureClick({ ...gesture, dragged: true }, { id: 1, x: 100, y: 200 }), false);
    assert.equal(isFixtureClick(gesture, { id: 2, x: 100, y: 200 }), false);
    assert.equal(isFixtureClick(null, { id: 1, x: 100, y: 200 }), false);
    // A 2x canvas retains the same six-CSS-pixel click tolerance.
    const highResolution = { ...gesture, downX: 200, downY: 400, tolerance: 12 };
    assert.ok(isFixtureClick(highResolution, { id: 1, x: 210, y: 400 }));
    assert.equal(isFixtureClick(highResolution, { id: 1, x: 214, y: 400 }), false);
});

// Minimal DOM surface for exercising real purchase buttons without a new browser dependency.
class Element extends EventTarget {
    constructor() { super(); this.children = []; this.hidden = false; this.disabled = false; this.attributes = {}; this.style = {}; this.dataset = {}; }
    append(...children) { children.forEach(child => { child.parentElement = this; }); this.children.push(...children); }
    replaceChildren(...children) { this.children = []; this.append(...children); }
    querySelector(selector) { return findClass(this, selector.slice(1)); }
    closest(selector) { let node = this; while (node) { if ((node.className ?? '').split(' ').includes(selector.slice(1))) return node; node = node.parentElement; } return null; }
    insertBefore(node, before) { node.parentElement = this; this.children.splice(this.children.indexOf(before), 0, node); }
    remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this); }
    setAttribute(key, value) { this.attributes[key] = value; }
    focus() { document.activeElement = this; }
    click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
}

function findClass(node, className) {
    if ((node.className ?? '').split(' ').includes(className)) return node;
    for (const child of node.children) {
        const found = findClass(child, className);
        if (found) return found;
    }
}

function visibleText(node) {
    if (node.hidden) return '';
    return (node.textContent ?? '') + node.children.map(visibleText).join(' ');
}

test('fixture screens show level progress and a fruit collection, apply purchases, and close', t => {
    const originalDocument = globalThis.document;
    const ids = ['upgrade-screen', 'upgrade-title', 'upgrade-close', 'upgrade-list',
        'upgrade-feedback', 'game-container', 'upgrade-product', 'product-image',
        'product-name', 'product-level', 'product-price', 'product-description', 'product-multiplier', 'product-stall-bonus',
        'next-fruit-multiplier', 'fruit-reward', 'fruit-reward-name', 'fruit-reward-before', 'fruit-reward-after',
        'product-progress', 'product-progress-fill', 'product-progress-label',
        'fruit-collection-open', 'next-fruit-image', 'next-fruit-level',
        'fruit-collection', 'fruit-collection-close', 'fruit-collection-count', 'fruit-collection-list', 'collection-label',
        'stock-stat', 'stock-value', 'service-value', 'workers-stat', 'workers-value'];
    const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
    elements['upgrade-screen'].hidden = true;
    elements['fruit-collection'].hidden = true;
    globalThis.document = Object.assign(new EventTarget(), {
        getElementById: id => elements[id], createElement: () => new Element()
    });
    const simulation = new BusinessSimulation(site, layout);
    let changes = 0;
    const screen = createUpgradeScreen(simulation, { onChanged: () => { changes++; } });
    t.after(() => { screen.destroy(); globalThis.document = originalDocument; });
    const cards = elements['upgrade-list'].children;
    const productBuy = findClass(cards[0], 'upgrade-buy');
    const speedBuy = findClass(cards[1], 'upgrade-buy');
    const workerBuy = findClass(cards[2], 'upgrade-buy');
    const cashierBuy = findClass(cards[3], 'upgrade-buy');
    screen.open('apple');
    assert.equal(elements['upgrade-screen'].hidden, false);
    assert.equal(elements['game-container'].inert, true);
    assert.equal(document.activeElement, elements['upgrade-close']);
    assert.equal(elements['upgrade-title'].textContent, 'Fruit stand');
    assert.deepEqual(cards.map(card => card.hidden), [false, false, false, true]);
    assert.equal(elements['product-image'].attributes.src, fruitIcon(fruits[0]));
    assert.equal(elements['product-level'].textContent, 'Lv. 1');
    assert.equal(elements['product-price'].textContent, '$5');
    assert.equal(elements['product-description'].textContent, fruits[0].description);
    assert.equal(elements['product-progress-fill'].style.width, '0%');
    assert.equal(elements['product-progress-label'].textContent, '1 / 5');
    assert.equal(elements['product-progress'].attributes['aria-valuenow'], '1');
    assert.equal(elements['next-fruit-image'].attributes.src, fruitIcon(fruits[1]));
    assert.equal(elements['next-fruit-level'].textContent, 'Lv. 5');
    assert.equal(elements['next-fruit-multiplier'].textContent, '\u00d72');
    assert.equal(elements['product-multiplier'].textContent, '\u00d71');
    assert.equal(elements['fruit-reward-name'].textContent, 'Next fruit');
    assert.equal(elements['fruit-reward-before'].textContent, '$11');
    assert.equal(elements['fruit-reward-after'].textContent, '$22');
    assert.match(elements['fruit-collection-open'].className, /is-locked/);
    assert.doesNotMatch(elements['fruit-collection-open'].attributes['aria-label'], /Banana/);
    assert.equal(elements['fruit-collection-open'].attributes.title, 'Fruit collection');
    assert.doesNotMatch(elements['product-progress'].attributes['aria-valuetext'], /Banana/);
    assert.doesNotMatch(elements['fruit-reward'].attributes['aria-label'], /Banana/);
    const tiles = elements['fruit-collection-list'].children;
    assert.equal(tiles.length, 50);
    assert.deepEqual(tiles.map(tile => findClass(tile, 'fruit-tile-name').textContent), ['Apple', ...Array(49).fill('???')]);
    assert.doesNotMatch(tiles[1].attributes['aria-label'], /Banana/);
    assert.equal(findClass(tiles[2], 'fruit-tile-multiplier').textContent, '\u00d74');
    assert.match(tiles[0].className, /unlocked current/);
    assert.match(tiles[1].className, /locked/);
    elements['fruit-collection-open'].click();
    assert.equal(elements['fruit-collection'].hidden, false);
    assert.equal(elements['upgrade-screen'].inert, true);
    assert.equal(document.activeElement, elements['fruit-collection-close']);
    assert.equal(elements['fruit-collection-count'].textContent, '1/50');
    const popupTab = new Event('keydown', { cancelable: true });
    popupTab.key = 'Tab'; popupTab.shiftKey = true;
    document.dispatchEvent(popupTab);
    assert.equal(document.activeElement, elements['fruit-collection-list']);
    const popupForward = new Event('keydown', { cancelable: true });
    popupForward.key = 'Tab';
    document.dispatchEvent(popupForward);
    assert.equal(document.activeElement, elements['fruit-collection-close']);
    const popupEscape = new Event('keydown'); popupEscape.key = 'Escape';
    document.dispatchEvent(popupEscape);
    assert.equal(elements['fruit-collection'].hidden, true);
    assert.equal(elements['upgrade-screen'].hidden, false);
    assert.equal(elements['upgrade-screen'].inert, false);
    assert.equal(document.activeElement, elements['fruit-collection-open']);
    elements['fruit-collection-open'].click();
    elements['fruit-collection-close'].click();
    assert.equal(elements['fruit-collection'].hidden, true);
    elements['fruit-collection-open'].click();
    elements['fruit-collection'].click();
    assert.equal(elements['fruit-collection'].hidden, true);
    elements['upgrade-close'].focus();
    assert.equal(findClass(cards[0], 'effect-before').textContent, '$5');
    assert.equal(findClass(cards[0], 'effect-after').textContent, '$7');
    assert.equal(findClass(cards[0], 'upgrade-gain').textContent, '+$2');
    assert.equal(speedBuy.disabled, true);
    assert.equal(findClass(speedBuy, 'buy-cost').textContent, '$40');
    assert.match(speedBuy.attributes['aria-label'], /insufficient funds/);
    assert.doesNotMatch(visibleText(elements['upgrade-list']), /unlocks|per sale|Need|Fully upgraded/i);
    simulation.money = 250;
    screen.update();
    const tab = new Event('keydown', { cancelable: true });
    tab.key = 'Tab';
    tab.shiftKey = true;
    document.dispatchEvent(tab);
    assert.equal(document.activeElement, workerBuy);
    assert.equal(tab.defaultPrevented, true);
    const forwardTab = new Event('keydown', { cancelable: true });
    forwardTab.key = 'Tab';
    document.dispatchEvent(forwardTab);
    assert.equal(document.activeElement, elements['upgrade-close']);
    speedBuy.click();
    assert.equal(simulation.upgradeLevels.servers, 1);
    assert.equal(simulation.money, 210);
    assert.equal(findClass(speedBuy, 'buy-cost').textContent, '$80');
    assert.equal(findClass(cards[1], 'effect-before').textContent, '1.02s');
    assert.equal(findClass(cards[1], 'effect-after').textContent, '0.84s');
    assert.equal(findClass(cards[1], 'upgrade-gain').textContent, '\u221218%');
    assert.equal(elements['service-value'].textContent, '1.02s');
    workerBuy.click();
    assert.equal(simulation.operations.servers.length, 2);
    assert.equal(findClass(workerBuy, 'buy-symbol').textContent, '\u2713');
    assert.equal(workerBuy.disabled, true);
    assert.equal(elements['workers-value'].textContent, '2');
    assert.equal(findClass(cards[2], 'upgrade-visual').children[1].className, 'worker-line');
    screen.open('cashier');
    assert.equal(elements['upgrade-title'].textContent, 'Cashier');
    assert.equal(elements['upgrade-product'].hidden, true);
    assert.equal(elements['stock-stat'].hidden, true);
    assert.equal(elements['workers-stat'].hidden, true);
    assert.deepEqual(cards.map(card => card.hidden), [true, true, true, false]);
    cashierBuy.click();
    assert.equal(simulation.upgradeLevels.cashiers, 1);
    assert.equal(simulation.money, 40);
    assert.equal(elements['service-value'].textContent, '1.19s');
    const escape = new Event('keydown');
    escape.key = 'Escape';
    document.dispatchEvent(escape);
    assert.equal(elements['upgrade-screen'].hidden, true);
    assert.equal(elements['game-container'].inert, false);
    assert.equal(document.activeElement, elements['game-container']);
    screen.open('apple');
    simulation.money = 1000;
    screen.update();
    productBuy.click();
    assert.equal(elements['product-price'].textContent, '$7');
    assert.match(elements['upgrade-feedback'].textContent, /\$7 per sale/);
    assert.equal(findClass(cards[0], 'effect-before').textContent, '$7');
    assert.equal(findClass(cards[0], 'effect-after').textContent, '$9');
    assert.equal(elements['product-progress-label'].textContent, '2 / 5');
    assert.ok(Number.parseFloat(elements['product-progress-fill'].style.width) > 0);
    for (let level = 2; level < 4; level++) productBuy.click();
    assert.equal(findClass(cards[0], 'upgrade-gain').textContent, '\u00d72');
    assert.match(cards[0].className, /evolution-ready/);
    assert.equal(findClass(cards[0], 'effect-before').textContent, '$11');
    assert.equal(findClass(cards[0], 'effect-after').textContent, '$22');
    productBuy.click();
    assert.equal(elements['product-image'].attributes.src, fruitIcon(fruits[1]));
    assert.equal(elements['product-image'].attributes.alt, 'Banana');
    assert.equal(elements['product-level'].textContent, 'Lv. 5');
    assert.equal(elements['product-price'].textContent, '$22');
    assert.equal(elements['product-multiplier'].textContent, '\u00d72');
    assert.equal(elements['product-progress-label'].textContent, '5 / 10');
    assert.equal(elements['next-fruit-level'].textContent, 'Lv. 10');
    assert.equal(elements['fruit-reward-before'].textContent, '$38');
    assert.equal(elements['fruit-reward-after'].textContent, '$76');
    assert.equal(elements['product-progress-fill'].style.width, '0%');
    assert.equal(elements['next-fruit-image'].attributes.src, fruitIcon(fruits[2]));
    assert.equal(elements['product-description'].textContent, fruits[1].description);
    assert.equal(elements['fruit-collection-count'].textContent, '2/50');
    assert.match(tiles[0].className, /unlocked$/);
    assert.match(tiles[1].className, /unlocked current/);
    assert.equal(findClass(tiles[1], 'fruit-tile-name').textContent, 'Banana');
    assert.match(tiles[1].attributes['aria-label'], /Banana/);
    assert.equal(findClass(tiles[2], 'fruit-tile-name').textContent, '???');
    assert.doesNotMatch(elements['fruit-collection-open'].attributes['aria-label'], /Orange/);
    simulation.upgradeLevels.product = MAX_PRODUCT_LEVEL;
    screen.update();
    assert.equal(elements['product-progress-fill'].style.width, '100%');
    assert.equal(elements['product-image'].attributes.alt, 'Celestial Cherry');
    assert.equal(elements['fruit-reward'].hidden, true);
    assert.ok(elements['product-price'].textContent.length < 12);
    assert.equal(elements['fruit-collection-count'].textContent, '50/50');
    assert.deepEqual(tiles.map(tile => findClass(tile, 'fruit-tile-name').textContent), fruits.map(fruit => fruit.name));
    assert.equal(elements['fruit-collection-open'].className, 'next-fruit');
    assert.match(tiles.at(-1).className, /unlocked current/);
    assert.equal(findClass(productBuy, 'buy-symbol').textContent, '\u2713');
    assert.equal(productBuy.disabled, true);
    elements['upgrade-close'].click();
    assert.equal(elements['upgrade-screen'].hidden, true);
    simulation.money = 500;
    assert.equal(simulation.buildSecondStall(), true);
    screen.open('meat');
    assert.equal(elements['upgrade-title'].textContent, 'Meat stall');
    assert.equal(elements['product-level'].textContent, 'Lv. 1');
    assert.equal(elements['product-price'].textContent, '$10');
    assert.equal(elements['product-stall-bonus'].hidden, false);
    assert.equal(elements['product-stall-bonus'].textContent, '\u00d72 sales');
    assert.equal(elements['product-name'].textContent, 'Chicken Breast');
    assert.equal(elements['collection-label'].textContent, 'Meat');
    assert.equal(elements['fruit-reward-before'].textContent, '$22');
    assert.equal(elements['fruit-reward-after'].textContent, '$44');
    assert.equal(elements['fruit-collection-list'].children.length, 50);
    assert.equal(elements['product-image'].attributes.src, fruitIcon(meats[0]));
    screen.open('cashier');
    screen.open('meat');
    assert.equal(findClass(elements['fruit-collection-list'].children[0], 'fruit-tile-name').textContent,
        'Chicken Breast', 'Switching through checkout must refresh the rebuilt meat collection');
    productBuy.click();
    assert.equal(simulation.stalls[1].upgradeLevels.product, 2);
    assert.equal(simulation.upgradeLevels.product, MAX_PRODUCT_LEVEL);
    assert.equal(elements['product-price'].textContent, '$14');
    assert.equal(findClass(cards[0], 'upgrade-gain').textContent, '+$4');
    workerBuy.click();
    assert.equal(simulation.stalls[1].operations.servers.length, 2);
    for (let level = 2; level < 5; level++) productBuy.click();
    assert.equal(elements['product-name'].textContent, 'Pork Chop');
    assert.equal(elements['product-price'].textContent, '$44');
    assert.equal(elements['fruit-collection-count'].textContent, '2/50');
    const meatTiles = elements['fruit-collection-list'].children;
    assert.equal(findClass(meatTiles[1], 'fruit-tile-name').textContent, 'Pork Chop');
    assert.equal(findClass(meatTiles[2], 'fruit-tile-name').textContent, '???');
    assert.equal(elements['next-fruit-image'].attributes.src, fruitIcon(meats[2]));
    screen.open('apple');
    assert.equal(elements['product-stall-bonus'].hidden, true);
    assert.equal(elements['product-level'].textContent, `Lv. ${MAX_PRODUCT_LEVEL}`);
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    simulation.money = 100_000;
    screen.open('meat');
    const beforeHold = simulation.stalls[1].upgradeLevels.product;
    const press = () => productBuy.dispatchEvent(Object.assign(new Event('pointerdown', { cancelable: true }),
        { button: 0, pointerId: 9, isPrimary: true }));
    press();
    assert.equal(simulation.stalls[1].upgradeLevels.product, beforeHold + 1);
    t.mock.timers.tick(120);
    assert.equal(simulation.stalls[1].upgradeLevels.product, beforeHold + 2);
    for (let step = 0; step < 14; step++) t.mock.timers.tick(20);
    const beforeFast = simulation.stalls[1].upgradeLevels.product;
    const beforeChanges = changes;
    for (let step = 0; step < 5; step++) t.mock.timers.tick(20);
    assert.equal(simulation.stalls[1].upgradeLevels.product - beforeFast, 20);
    assert.equal(changes - beforeChanges, 5, 'Save once per batch rather than once per upgrade');
    const afterHold = simulation.stalls[1].upgradeLevels.product;
    screen.open('apple');
    t.mock.timers.tick(1000);
    assert.equal(simulation.stalls[1].upgradeLevels.product, afterHold, 'Changing fixtures stops the old hold');
    assert.equal(simulation.upgradeLevels.product, MAX_PRODUCT_LEVEL);
    screen.open('meat');
    press();
    elements['fruit-collection-open'].click();
    t.mock.timers.tick(1000);
    assert.equal(simulation.stalls[1].upgradeLevels.product, afterHold + 1, 'Opening the collection stops upgrading');
});

test('build sidebar keeps the shop interactive, builds both fixtures, and upgrades advertising', t => {
    const originalDocument = globalThis.document;
    const ids = ['build-open', 'build-screen', 'build-close', 'build-buy', 'game-container',
        'build-feedback', 'build-product-image', 'build-sale-value', 'build-sale-badge',
        'build-stall-title', 'build-stall-count', 'build-stall-location', 'build-cashier-title', 'build-cashier-count',
        'build-cashier-buy', 'advertising-buy', 'customer-flow-value', 'advertising-level',
        'advertising-current', 'advertising-arrow', 'advertising-next', 'advertising-progress', 'advertising-progress-fill'];
    const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
    globalThis.document = Object.assign(new EventTarget(), {
        getElementById: id => elements[id], createElement: () => new Element()
    });
    const simulation = new BusinessSimulation(site, createWarehouseLayout(site.warehouse.width, site.warehouse.height));
    let openings = 0, builds = 0;
    const screen = createBuildScreen(simulation, { beforeOpen: () => openings++, onBuilt: () => builds++ });
    t.after(() => { screen.destroy(); globalThis.document = originalDocument; });
    elements['build-open'].click();
    assert.equal(openings, 1);
    assert.equal(elements['build-screen'].hidden, false);
    assert.notEqual(elements['game-container'].inert, true);
    assert.equal(elements['build-open'].attributes['aria-expanded'], 'true');
    assert.equal(elements['build-sale-value'].textContent, '$10');
    assert.equal(elements['build-buy'].disabled, true);
    assert.match(elements['build-buy'].attributes['aria-label'], /insufficient funds/);
    simulation.money = 100;
    screen.update();
    assert.equal(elements['build-buy'].disabled, false);
    const tab = new Event('keydown', { cancelable: true }); tab.key = 'Tab'; tab.shiftKey = true;
    document.dispatchEvent(tab);
    assert.equal(tab.defaultPrevented, false, 'The sidebar must not trap focus away from the shop');
    const escape = new Event('keydown'); escape.key = 'Escape';
    document.dispatchEvent(escape);
    assert.equal(elements['build-screen'].hidden, true);
    assert.notEqual(elements['game-container'].inert, true);
    assert.equal(document.activeElement, elements['build-open']);
    elements['build-open'].click();
    elements['build-buy'].click();
    assert.equal(builds, 1);
    assert.equal(simulation.stalls.length, 2);
    assert.equal(simulation.money, 0);
    assert.equal(elements['build-screen'].hidden, false, 'Construction leaves the sidebar open');
    assert.equal(elements['build-buy'].disabled, true);
    assert.equal(elements['build-stall-title'].textContent, 'Meat stall');
    assert.equal(elements['build-stall-count'].textContent, '1/1');
    elements['build-buy'].click();
    assert.equal(builds, 1);
    simulation.money = 75;
    screen.update();
    elements['build-cashier-buy'].click();
    assert.equal(builds, 2);
    assert.equal(simulation.cashiersBuilt, 2);
    assert.equal(simulation.checkouts.length, 3);
    assert.equal(elements['build-cashier-buy'].disabled, true);
    assert.equal(elements['customer-flow-value'].textContent, '12/min');
    assert.equal(elements['advertising-next'].textContent, '15/min');
    assert.equal(elements['advertising-buy'].disabled, true);
    simulation.money = 75;
    screen.update();
    elements['advertising-buy'].click();
    assert.equal(simulation.advertisingLevel, 1);
    assert.equal(elements['customer-flow-value'].textContent, '15/min');
    assert.equal(elements['advertising-next'].textContent, '18/min');
    assert.equal(elements['advertising-level'].textContent, '1/6');
    assert.equal(elements['advertising-progress'].attributes['aria-valuenow'], '1');
    simulation.money = 10_000;
    screen.update();
    while (!elements['advertising-buy'].disabled) elements['advertising-buy'].click();
    assert.equal(simulation.advertisingLevel, 6);
    assert.equal(elements['customer-flow-value'].textContent, '30/min');
    assert.equal(elements['advertising-progress-fill'].style.width, '100%');
    assert.equal(elements['advertising-arrow'].hidden, true);
    simulation.money = 100_000;
    screen.update();
    while (!elements['build-buy'].disabled) elements['build-buy'].click();
    while (!elements['build-cashier-buy'].disabled) elements['build-cashier-buy'].click();
    assert.equal(simulation.stalls.length, 2);
    assert.equal(simulation.cashiersBuilt, 4);
    assert.equal(simulation.checkouts.length, 5);
    assert.equal(elements['build-stall-count'].textContent, '1/1');
    assert.equal(elements['build-cashier-count'].textContent, '4/4');
    assert.match(elements['build-buy'].textContent, /1\/1/);
    elements['build-close'].click();
    assert.equal(elements['build-screen'].hidden, true);
});

test('large sale values and multipliers remain readable without altering simulation amounts', () => {
    assert.equal(formatMoney(5), '$5');
    assert.equal(formatMoney(999), '$999');
    assert.equal(formatMoney(1000), '$1K');
    assert.equal(formatMoney(12_345), '$12.3K');
    assert.equal(formatMoney(999_999), '$1M');
    assert.equal(formatMoney(1_000_000_000_000_000_000), '$1Qi');
    assert.equal(formatMultiplier(2), '\u00d72');
    assert.equal(formatMultiplier(1_048_576), '\u00d71.05M');
});


function mockShipDocument(t) {
    const previous = globalThis.document;
    const html = readFileSync(new URL('./fixtures/legacy-index.html', import.meta.url), 'utf8');
    const ids = [...html.matchAll(/id="([^"]+)"/g)].map(match => match[1]);
    const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
    elements['upgrade-screen'].hidden = elements['fruit-collection'].hidden = true;
    globalThis.document = Object.assign(new EventTarget(), {
        getElementById: id => elements[id], createElement: () => new Element()
    });
    elements.restore = () => { globalThis.document = previous; };
    return elements;
}

test('ship shop menus purchase independent cashiers and displays while omitting counter servers', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation(); ship.money = 10000; ship.buildStall();
    let selectedSystem;
    const screen = createUpgradeScreen(ship, { onSystem: kind => { selectedSystem = kind; } });
    t.after(() => { screen.destroy(); elements.restore(); });
    screen.open('meat');
    const cards = elements['upgrade-list'].children;
    assert.deepEqual(cards.slice(0, 4).map(c => c.hidden), [false, false, true, false]);
    assert.equal(elements['upgrade-title'].textContent, 'Primal Cuts');
    const cashier = findClass(cards[4], 'upgrade-buy'), stall = findClass(cards[5], 'upgrade-buy');
    cashier.click();
    assert.deepEqual(ship.stalls.map(s => s.operations.cashiers.length), [1, 2]);
    assert.equal(cashier.disabled, false);
    stall.click(); assert.equal(selectedSystem, 'ship');
    ship.expandShop(1); screen.update(); stall.click();
    assert.equal(ship.stalls[1].displaysBuilt, 2);
    assert.equal(ship.stalls[0].displaysBuilt, 1);
    screen.open('meat:1');
    assert.equal(elements['product-level'].textContent, 'Lv. 1');
    findClass(cards[0], 'upgrade-buy').click();
    assert.equal(ship.getDisplayLevels(1, 1).product, 2);
    assert.equal(ship.getDisplayLevels(1, 0).product, 1);
    assert.equal(elements['upgrade-title'].textContent, 'Primal Cuts / Stall 2');
    const scanner = findClass(cards[3], 'upgrade-buy'); scanner.click();
    assert.equal(ship.stalls[1].upgradeLevels.cashiers, 1);
    assert.equal(ship.stalls[0].upgradeLevels.cashiers, 0);
    screen.open('apple'); cashier.click();
    assert.deepEqual(ship.stalls.map(s => s.operations.cashiers.length), [2, 2]);
});

test('elevator and cargo screens apply real upgrades and the management menu links to deck expansion', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation(); ship.money = 10000; ship.buildStall();
    const systems = createShipSystemsScreen(ship);
    let management;
    t.after(() => { management?.destroy(); systems.destroy(); elements.restore(); });
    systems.open('lift');
    const panel = elements.app.children[0];
    let list = findClass(panel, 'system-list');
    findClass(list.children[0], 'upgrade-buy').click();
    findClass(list.children[1], 'upgrade-buy').click();
    assert.equal(ship.liftSpeed, 180); assert.equal(ship.liftCapacity, 2);
    assert.equal(elements['game-container'].inert, true);
    systems.close(); assert.equal(elements['game-container'].inert, false);
    systems.open('stockroom'); list = findClass(panel, 'system-list');
    const stockerCards = list.children.filter(child => child.className === 'system-card');
    findClass(stockerCards[0], 'upgrade-buy').click();
    findClass(stockerCards[3], 'upgrade-buy').click();
    assert.equal(ship.getStockerOffer(0, 'speed').level, 1);
    assert.equal(ship.getStockerOffer(1, 'capacity').level, 1);
    systems.close();
    const content = new Element(); content.className = 'build-sidebar-content';
    const fruitCard = new Element(); fruitCard.className = 'build-card'; fruitCard.append(elements['build-buy']);
    const cashierCard = new Element(); cashierCard.className = 'build-card'; cashierCard.append(elements['build-cashier-buy']);
    const ads = new Element(); ads.className = 'advertising-card';
    content.append(fruitCard, cashierCard, ads); elements['build-screen'].append(content);
    management = createBuildScreen(ship, { onSelect: kind => systems.open(kind) });
    management.open();
    assert.ok(!fruitCard.hidden && cashierCard.hidden, 'The next department is available while cashier purchases stay in each shop');
    const deckButton = content.children.flatMap(card => card.children).find(node => node.textContent === 'Room permits \u2192');
    assert.ok(deckButton); deckButton.click();
    assert.equal(elements['build-screen'].hidden, true);
    list = findClass(panel, 'system-list');
    findClass(list.children[1], 'upgrade-buy').click();
    assert.equal(ship.stalls[1].expansion, 1); assert.equal(ship.stalls[0].expansion, 0);
});


test('Build purchases Aurora before the fashion departments and progresses through every department before hiding completed department purchases', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation(); ship.money = 99;
    const content = new Element(); content.className = 'build-sidebar-content';
    const meatCard = new Element(); meatCard.className = 'build-card'; meatCard.append(elements['build-buy']);
    const cashierCard = new Element(); cashierCard.className = 'build-card'; cashierCard.append(elements['build-cashier-buy']);
    const ads = new Element(); ads.className = 'advertising-card';
    content.append(meatCard, cashierCard, ads); elements['build-screen'].append(content);
    const menu = createBuildScreen(ship);
    t.after(() => { menu.destroy(); elements.restore(); });
    menu.open(); assert.equal(meatCard.hidden, false); assert.equal(elements['build-buy'].disabled, true);
    assert.equal(cashierCard.hidden, true, 'Cashier purchases remain inside owned shops');
    ship.money = 100; menu.update(); assert.equal(elements['build-buy'].disabled, false);
    elements['build-buy'].click();
    assert.equal(ship.money, 0); assert.equal(ship.stalls[1].type, 'meat');
    assert.equal(meatCard.hidden, false);
    assert.equal(elements['build-stall-title'].textContent, 'Golden Crust');
    assert.equal(elements['build-buy'].disabled, true);
    ship.money = 500; menu.update(); elements['build-buy'].click();
    assert.equal(ship.stalls[2].name, 'Golden Crust'); assert.equal(meatCard.hidden, false);
    assert.equal(elements['build-stall-title'].textContent, 'Cosmic Sips');
    assert.equal(elements['build-buy'].disabled, true);
    ship.money = 2000; menu.update(); elements['build-buy'].click();
    assert.equal(ship.stalls[3].name, 'Cosmic Sips'); assert.equal(meatCard.hidden, false);
    assert.equal(elements['build-stall-title'].textContent, 'Crunch Central');
    ship.money = 8000; menu.update(); elements['build-buy'].click();
    assert.equal(ship.stalls[4].name, 'Crunch Central'); assert.equal(meatCard.hidden, false);
    assert.equal(elements['build-stall-title'].textContent, 'Sole Society');
    assert.equal(elements['build-buy'].disabled, true);
    ship.money = 20000; menu.update();
    const shipCard = content.children.find(card => card.className.includes('fleet-purchase'));
    findClass(shipCard, 'upgrade-buy').click();
    assert.equal(ship.secondShipOwned, true); assert.equal(ship.money, 0);
    ship.money = 32000; menu.update(); elements['build-buy'].click();
    assert.equal(ship.stalls[5].name, 'Sole Society'); assert.equal(meatCard.hidden, false);
    assert.equal(elements['build-stall-title'].textContent, 'Aesthetic Attires');
    ship.money = 128000; menu.update(); elements['build-buy'].click();
    assert.equal(ship.stalls[6].name, 'Aesthetic Attires'); assert.equal(meatCard.hidden, true);
});

test('rear dock console locks until the first column opens and purchases up to six total ports', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation(); ship.money = 1e9;
    let changes = 0;
    const screen = createShipSystemsScreen(ship, { onChanged: () => { changes++; } });
    t.after(() => { screen.destroy(); elements.restore(); });
    screen.open('docks');
    const panel = elements.app.children[0], list = findClass(panel, 'system-list');
    const button = findClass(list.children[0], 'upgrade-buy');
    assert.equal(button.disabled, true); assert.equal(button.textContent, 'Locked');
    while (ship.stalls.length < 5) ship.buildStall();
    screen.update(); assert.equal(button.disabled, false);
    button.click(); assert.equal(ship.docks.length, 2);
    button.click(); assert.equal(ship.docks.length, 3);
    for (let i = 0; i < 3; i++) button.click();
    assert.equal(ship.docks.length, 6);
    assert.equal(button.disabled, true); assert.equal(changes, 5);
});

test('Golden Crust shows its pixel products, hidden discoveries and independent stall upgrades', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation();
    ship.money = 10000; ship.buildStall(); ship.buildStall();
    const screen = createUpgradeScreen(ship);
    t.after(() => { screen.destroy(); elements.restore(); });
    screen.open('bakery');
    assert.equal(elements['upgrade-title'].textContent, 'Golden Crust');
    assert.equal(elements['product-name'].textContent, 'White Bread');
    assert.equal(elements['product-price'].textContent, '$20');
    assert.equal(elements['collection-label'].textContent, 'Bakery');
    assert.equal(elements['product-image'].attributes.src, fruitIcon(ship.getProduct(2)));
    const tiles = elements['fruit-collection-list'].children;
    assert.equal(tiles.length, 50);
    assert.equal(findClass(tiles[1], 'fruit-tile-name').textContent, '???');
    const buy = findClass(elements['upgrade-list'].children[0], 'upgrade-buy');
    for (let i = 0; i < 4; i++) buy.click();
    assert.equal(elements['product-name'].textContent, 'Baguette');
    elements['fruit-collection-open'].click();
    assert.equal(elements['fruit-collection-count'].textContent, '2/50');
    elements['fruit-collection-close'].click();
    ship.expandShop(2); ship.buildDisplay(2); screen.open('bakery:1'); buy.click();
    assert.equal(ship.getDisplayLevels(2, 1).product, 2);
    assert.equal(ship.getDisplayLevels(2, 0).product, 5);
    assert.equal(ship.getDisplayLevels(0).product, 1);
    assert.equal(elements['upgrade-title'].textContent, 'Golden Crust / Stall 2');
});

test('Cosmic Sips has its own drink collection, upgrades, cashiers and extra stalls', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation();
    ship.money = 100000; ship.buildStall(); ship.buildStall(); ship.buildStall();
    const screen = createUpgradeScreen(ship);
    t.after(() => { screen.destroy(); elements.restore(); });
    screen.open('beverage');
    assert.equal(elements['upgrade-title'].textContent, 'Cosmic Sips');
    assert.equal(elements['upgrade-screen'].attributes['data-department'], 'beverage');
    assert.equal(elements['product-name'].textContent, 'Bottled Water');
    assert.equal(elements['product-price'].textContent, '$40');
    assert.equal(elements['collection-label'].textContent, 'Drinks');
    assert.equal(elements['product-image'].attributes.src, fruitIcon(ship.getProduct(3)));
    const tiles = elements['fruit-collection-list'].children;
    assert.equal(tiles.length, 50);
    assert.equal(findClass(tiles[1], 'fruit-tile-name').textContent, '???');
    const cards = elements['upgrade-list'].children;
    const buy = findClass(cards[0], 'upgrade-buy');
    for (let i = 0; i < 4; i++) buy.click();
    assert.equal(elements['product-name'].textContent, 'Apple Juice');
    elements['fruit-collection-open'].click();
    assert.equal(elements['fruit-collection-count'].textContent, '2/50');
    elements['fruit-collection-close'].click();
    findClass(cards[4], 'upgrade-buy').click();
    assert.equal(ship.stalls[3].operations.cashiers.length, 2);
    ship.expandShop(3); screen.update(); findClass(cards[5], 'upgrade-buy').click();
    screen.open('beverage:1'); buy.click();
    assert.equal(ship.getDisplayLevels(3, 1).product, 2);
    assert.equal(ship.getDisplayLevels(3, 0).product, 5);
    assert.equal(ship.getDisplayLevels(2).product, 1);
});

test('Crunch Central has its own snack collection, upgrades, cashiers and extra stalls', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation();
    ship.money = 100000; ship.buildStall(); ship.buildStall(); ship.buildStall(); ship.buildStall();
    const screen = createUpgradeScreen(ship);
    t.after(() => { screen.destroy(); elements.restore(); });
    screen.open('snack');
    assert.equal(elements['upgrade-title'].textContent, 'Crunch Central');
    assert.equal(elements['upgrade-screen'].attributes['data-department'], 'snack');
    assert.equal(elements['product-name'].textContent, 'Potato Chips');
    assert.equal(elements['product-price'].textContent, '$80');
    assert.equal(elements['collection-label'].textContent, 'Snacks');
    assert.equal(elements['product-image'].attributes.src, fruitIcon(ship.getProduct(4)));
    const tiles = elements['fruit-collection-list'].children;
    assert.equal(tiles.length, 50);
    assert.equal(findClass(tiles[1], 'fruit-tile-name').textContent, '???');
    const cards = elements['upgrade-list'].children;
    const buy = findClass(cards[0], 'upgrade-buy');
    for (let i = 0; i < 4; i++) buy.click();
    assert.equal(elements['product-name'].textContent, 'Salted Pretzels');
    elements['fruit-collection-open'].click();
    assert.equal(elements['fruit-collection-count'].textContent, '2/50');
    elements['fruit-collection-close'].click();
    findClass(cards[4], 'upgrade-buy').click();
    assert.equal(ship.stalls[4].operations.cashiers.length, 2);
    ship.expandShop(4); screen.update(); findClass(cards[5], 'upgrade-buy').click();
    screen.open('snack:1'); buy.click();
    assert.equal(ship.getDisplayLevels(4, 1).product, 2);
    assert.equal(ship.getDisplayLevels(4, 0).product, 5);
    assert.equal(ship.getDisplayLevels(3).product, 1);
});

test('Sole Society has its own footwear collection, upgrades, cashiers and extra stalls', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation();
    ship.money = 100000; ship.buildStall(); ship.buildStall(); ship.buildStall(); ship.buildStall(); ship.buyShip(); ship.buildStall();
    const screen = createUpgradeScreen(ship);
    t.after(() => { screen.destroy(); elements.restore(); });
    screen.open('footwear');
    assert.equal(elements['upgrade-title'].textContent, 'Sole Society');
    assert.equal(elements['upgrade-screen'].attributes['data-department'], 'footwear');
    assert.equal(elements['product-name'].textContent, 'Flip-Flops');
    assert.equal(elements['product-price'].textContent, '$160');
    assert.equal(elements['collection-label'].textContent, 'Footwear');
    assert.equal(elements['product-image'].attributes.src, fruitIcon(ship.getProduct(5)));
    const tiles = elements['fruit-collection-list'].children;
    assert.equal(tiles.length, 50);
    assert.equal(findClass(tiles[1], 'fruit-tile-name').textContent, '???');
    const cards = elements['upgrade-list'].children;
    const buy = findClass(cards[0], 'upgrade-buy');
    for (let i = 0; i < 4; i++) buy.click();
    assert.equal(elements['product-name'].textContent, 'House Slippers');
    elements['fruit-collection-open'].click();
    assert.equal(elements['fruit-collection-count'].textContent, '2/50');
    elements['fruit-collection-close'].click();
    findClass(cards[4], 'upgrade-buy').click();
    assert.equal(ship.stalls[5].operations.cashiers.length, 2);
    ship.expandShop(5); screen.update(); findClass(cards[5], 'upgrade-buy').click();
    screen.open('footwear:1'); buy.click();
    assert.equal(ship.getDisplayLevels(5, 1).product, 2);
    assert.equal(ship.getDisplayLevels(5, 0).product, 5);
    assert.equal(ship.getDisplayLevels(4).product, 1);
});


test('the second elevator has its own clickable speed and capacity upgrades', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation(); ship.money = 1e8;
    while (ship.buildStall()) {} ship.buyShip(); while (ship.buildStall()) {}
    const systems = createShipSystemsScreen(ship);
    t.after(() => { systems.destroy(); elements.restore(); });
    systems.open('wingLift');
    const panel = elements.app.children[0], list = findClass(panel, 'system-list');
    findClass(list.children[0], 'upgrade-buy').click();
    findClass(list.children[1], 'upgrade-buy').click();
    assert.equal(ship.getLiftOffer('speed', 'wing').current, 180);
    assert.equal(ship.getLiftOffer('capacity', 'wing').current, 2);
    assert.equal(ship.getLiftOffer('speed').current, 120);
    assert.equal(ship.getLiftOffer('capacity').current, 1);
    systems.close(); assert.equal(elements['game-container'].inert, false);
});

test('Aesthetic Attires has its own clothing collection, upgrades, cashiers and extra stalls', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation();
    ship.money = 1000000; ship.buildStall(); ship.buildStall(); ship.buildStall(); ship.buildStall(); ship.buyShip(); ship.buildStall(); ship.buildStall();
    const screen = createUpgradeScreen(ship);
    t.after(() => { screen.destroy(); elements.restore(); });
    screen.open('clothing');
    assert.equal(elements['upgrade-title'].textContent, 'Aesthetic Attires');
    assert.equal(elements['upgrade-screen'].attributes['data-department'], 'clothing');
    assert.equal(elements['product-name'].textContent, 'Plain T-Shirt');
    assert.equal(elements['product-price'].textContent, '$320');
    assert.equal(elements['collection-label'].textContent, 'Clothing');
    assert.equal(elements['product-image'].attributes.src, fruitIcon(ship.getProduct(6)));
    const tiles = elements['fruit-collection-list'].children;
    assert.equal(tiles.length, 50);
    assert.equal(findClass(tiles[1], 'fruit-tile-name').textContent, '???');
    const cards = elements['upgrade-list'].children;
    const buy = findClass(cards[0], 'upgrade-buy');
    for (let i = 0; i < 4; i++) buy.click();
    assert.equal(elements['product-name'].textContent, 'Cotton Tank Top');
    elements['fruit-collection-open'].click();
    assert.equal(elements['fruit-collection-count'].textContent, '2/50');
    elements['fruit-collection-close'].click();
    findClass(cards[4], 'upgrade-buy').click();
    assert.equal(ship.stalls[6].operations.cashiers.length, 2);
    ship.expandShop(6); screen.update(); findClass(cards[5], 'upgrade-buy').click();
    screen.open('clothing:1'); buy.click();
    assert.equal(ship.getDisplayLevels(6, 1).product, 2);
    assert.equal(ship.getDisplayLevels(6, 0).product, 5);
    assert.equal(ship.getDisplayLevels(5).product, 1);
});



test('Manage shows one current vessel, locks unpurchased ships, and switches without changing money', t => {
    const elements = mockShipDocument(t), ship = new ShipSimulation(); ship.money = 1e9;
    const selected = [], screen = createFleetScreen(ship, { onSelected: id => selected.push(id) });
    t.after(() => { screen.destroy(); elements.restore(); });
    elements['fleet-open'].click();
    const panel = elements.app.children[0], list = findClass(panel, 'fleet-list');
    const main = findClass(list.children[0], 'upgrade-buy'), aurora = findClass(list.children[1], 'upgrade-buy');
    assert.equal(main.disabled, true); assert.equal(aurora.disabled, true);
    assert.equal(elements['game-container'].inert, true);
    while (ship.buildStall()) {} ship.buyShip(); screen.update();
    assert.equal(aurora.disabled, false);
    const money = ship.money; aurora.click();
    assert.equal(ship.selectedShip, 1); assert.deepEqual(selected, [1]); assert.equal(ship.money, money);
    assert.equal(panel.hidden, true); assert.equal(elements['game-container'].inert, false);
    screen.open(); assert.equal(main.disabled, false); assert.equal(aurora.disabled, true);
    main.click(); assert.equal(ship.selectedShip, 0); assert.deepEqual(selected, [1, 0]);
});
