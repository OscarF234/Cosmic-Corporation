import test from 'node:test';
import assert from 'node:assert/strict';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { captureSave, restoreSave, validateSave, createSaveStore, SAVE_KEY } from '../src/game/simulation/saveGame.js';
import { createSaveControls } from '../src/game/ui/saveControls.js';

const newShop = () => new BusinessSimulation(site, createWarehouseLayout(site.warehouse.width, site.warehouse.height));
function memoryStorage() {
    const values = new Map();
    return { values, getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}

test('a save file restores independent departments, workers, cashiers, inventory, money, and advertising', () => {
    const shop = newShop();
    shop.money = 100_000;
    shop.buildStall();
    while (shop.buildCashier()) { /* Build all checkouts. */ }
    for (let index = 0; index < 2; index++) {
        shop.buyUpgrade('workers', index);
        shop.buyUpgrade('servers', index);
        for (let level = 1; level < (index ? 10 : 5); level++) shop.buyUpgrade('product', index);
        shop.stalls[index].operations.takeApple();
    }
    shop.buyUpgrade('cashiers');
    shop.buyAdvertising();
    shop.buyAdvertising();
    shop.money = 1234;
    shop.sales = 42;
    const file = JSON.stringify(captureSave(shop));
    const restored = newShop();
    restoreSave(restored, JSON.parse(file));
    assert.deepEqual(captureSave(restored), JSON.parse(file));
    assert.equal(restored.getProduct(0).name, 'Banana');
    assert.equal(restored.getProduct(1).name, 'Ground Beef');
    assert.equal(restored.getProduct(1).price, shop.getProduct(1).price);
    assert.equal(restored.operations.cashiers.length, 4);
    assert.equal(restored.appleLanes.length, 4);
    assert.equal(new Set(restored.employees.map(person => person.id)).size, restored.employees.length);
    restored.spawnTimer = Infinity;
    for (let frame = 0; frame < 120 * 30; frame++) restored.update(1 / 30);
    assert.ok(restored.sales > 42, 'The restored shop should continue serving customers');
    assert.ok(restored.stalls.every(stall => stall.operations.inventory.apples === 14));
});

test('reset removes only the game save and reopening starts with the original shop', () => {
    const storage = memoryStorage();
    const store = createSaveStore(() => storage);
    storage.setItem('unrelated-setting', 'keep');
    const shop = newShop();
    shop.money = 2000;
    shop.buildStall();
    assert.equal(store.write(captureSave(shop)), true);
    assert.equal(store.load().data.money, 1900);
    assert.equal(store.reset(), true);
    assert.equal(storage.getItem(SAVE_KEY), null);
    assert.equal(storage.getItem('unrelated-setting'), 'keep');
    assert.equal(store.load().data, null);
    const fresh = newShop();
    assert.equal(fresh.money, 0);
    assert.equal(fresh.stalls.length, 1);
    assert.equal(fresh.checkouts.length, 1);
    assert.equal(fresh.upgradeLevels.product, 1);
});

test('corrupt, unsupported, and unavailable saves fail safely without overwriting stored data', () => {
    const storage = memoryStorage();
    const store = createSaveStore(() => storage);
    storage.setItem(SAVE_KEY, '{broken');
    assert.ok(store.load().error);
    assert.equal(storage.getItem(SAVE_KEY), '{broken');
    assert.equal(store.write({ version: 999 }), false);
    assert.equal(storage.getItem(SAVE_KEY), '{broken');
    const blocked = createSaveStore(() => { throw new Error('Storage disabled'); });
    assert.ok(blocked.load().error);
    assert.equal(blocked.write(captureSave(newShop())), false);
    assert.equal(blocked.reset(), false);
    const saved = captureSave(newShop());
    for (const money of [NaN, Infinity, -1, '100']) {
        assert.throws(() => validateSave({ ...saved, money }));
    }
    assert.throws(() => validateSave({ ...saved, stalls: [{ type: 'unknown' }] }));
});

test('imported levels and counts stay within real game limits', () => {
    const saved = captureSave(newShop());
    saved.cashiers = 999;
    saved.advertisingLevel = 999;
    saved.checkoutLevel = 999;
    saved.stalls[0].levels = { product: 99999, servers: -5, workers: 999 };
    saved.stalls[0].stock = -99;
    const restored = newShop();
    restoreSave(restored, saved);
    assert.equal(restored.checkouts.length, 4);
    assert.equal(restored.advertisingLevel, 6);
    assert.equal(restored.upgradeLevels.cashiers, 3);
    assert.equal(restored.upgradeLevels.product, 6500);
    assert.equal(restored.upgradeLevels.servers, 0);
    assert.equal(restored.operations.servers.length, 2);
    assert.equal(restored.operations.inventory.apples, 0);
});

test('save controls download valid JSON and require confirmation for reset and import', async t => {
    class Element extends EventTarget {
        click() { this.dispatchEvent(new Event('click')); }
        remove() {}
    }
    const previousDocument = globalThis.document, previousWindow = globalThis.window;
    const ids = ['save-status', 'save-export', 'save-import', 'save-file', 'save-reset'];
    const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
    let accept = false, resets = 0, imported = null, downloaded = null, link = null;
    const originalURL = URL.createObjectURL;
    URL.createObjectURL = blob => { downloaded = blob; return 'blob:test'; };
    globalThis.document = { getElementById: id => elements[id],
        createElement: () => (link = new Element()), body: { append() {} } };
    globalThis.window = { confirm: () => accept, setTimeout() {} };
    const save = captureSave(newShop());
    const controls = createSaveControls({ getSave: () => save, saveGame: () => true,
        resetGame: () => resets++, importGame: data => { imported = data; } });
    t.after(() => {
        controls.destroy();
        globalThis.document = previousDocument;
        globalThis.window = previousWindow;
        URL.createObjectURL = originalURL;
    });
    elements['save-export'].click();
    assert.equal(link.download, 'idle-empire-save.json');
    assert.deepEqual(validateSave(JSON.parse(await downloaded.text())), save);
    elements['save-reset'].click();
    assert.equal(resets, 0);
    accept = true;
    elements['save-reset'].click();
    assert.equal(resets, 1);
    elements['save-file'].files = [{ size: 100, text: async () => JSON.stringify(save) }];
    elements['save-file'].dispatchEvent(new Event('change'));
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.deepEqual(imported, save);
    imported = null;
    accept = false;
    elements['save-file'].dispatchEvent(new Event('change'));
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(imported, null);
    elements['save-file'].files = [{ size: 10, text: async () => '{broken' }];
    elements['save-file'].dispatchEvent(new Event('change'));
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(imported, null);
    assert.match(elements['save-status'].textContent, /progress is safe/);
    controls.destroy();
    accept = true;
    elements['save-reset'].click();
    assert.equal(resets, 1, 'Restarting the scene must remove old button listeners');
});
