import test from 'node:test';
import assert from 'node:assert/strict';
import { holdToRepeat } from '../src/game/ui/holdToRepeat.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';

const event = (type, fields = {}) => Object.assign(new Event(type, { cancelable: true }), fields);

function setup(t, purchase, options = {}) {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const previousDocument = globalThis.document;
    globalThis.document = new EventTarget();
    const button = new EventTarget();
    button.disabled = false;
    button.focus = () => {};
    const hold = holdToRepeat(button, purchase, options);
    t.after(() => { hold.destroy(); globalThis.document = previousDocument; });
    const press = () => button.dispatchEvent(event('pointerdown', { button: 0, pointerId: 7, isPrimary: true }));
    return { button, hold, press, tick: ms => t.mock.timers.tick(ms) };
}

test('holding buys immediately, repeats after a delay, and never double-buys on release', t => {
    let purchases = 0;
    const { button, press, tick } = setup(t, () => { purchases++; return true; });
    press();
    assert.equal(purchases, 1);
    tick(119);
    assert.equal(purchases, 1);
    tick(1);
    assert.equal(purchases, 2);
    tick(40);
    assert.equal(purchases, 3);
    document.dispatchEvent(event('pointerup', { pointerId: 7 }));
    button.dispatchEvent(event('click', { detail: 1, pointerType: 'mouse' }));
    tick(1000);
    assert.equal(purchases, 3);
    button.dispatchEvent(event('click', { detail: 0 }));
    assert.equal(purchases, 4, 'Keyboard and assistive-technology clicks still work');
});

test('a real product hold rechecks increasing prices and stops when money runs out', t => {
    const simulation = new BusinessSimulation(site, createWarehouseLayout(site.warehouse.width, site.warehouse.height));
    simulation.money = 48;
    let button;
    const controls = setup(t, () => {
        const bought = simulation.buyUpgrade('product');
        button.disabled = !simulation.getUpgrades().find(upgrade => upgrade.id === 'product').canBuy;
        return bought;
    });
    button = controls.button;
    controls.press();
    controls.tick(120);
    controls.tick(40);
    assert.equal(simulation.upgradeLevels.product, 4);
    assert.equal(simulation.money, 0);
    simulation.money = 1000;
    button.disabled = false;
    controls.tick(1000);
    assert.equal(simulation.upgradeLevels.product, 4, 'New income should not restart a finished hold');
});

test('a hold reaches 200 per second after 400ms and a new press resets the delay', t => {
    let purchases = 0;
    const { press, tick } = setup(t, () => { purchases++; return true; });
    press();
    for (let step = 0; step < 400; step++) tick(1);
    const perSecond = [];
    for (let second = 0; second < 3; second++) {
        const before = purchases;
        for (let step = 0; step < 1000; step++) tick(1);
        perSecond.push(purchases - before);
    }
    assert.deepEqual(perSecond, [200, 200, 200], 'The maximum rate should already be reached after 400ms');
    document.dispatchEvent(event('pointerup', { pointerId: 7 }));
    const beforeRestart = purchases;
    press();
    tick(119);
    assert.equal(purchases, beforeRestart + 1);
    tick(1);
    assert.equal(purchases, beforeRestart + 2);
    for (let step = 0; step < 39; step++) tick(1);
    assert.equal(purchases, beforeRestart + 2, 'The new hold should use the initial 40ms interval');
    tick(1);
    assert.equal(purchases, beforeRestart + 3);
});

test('late callbacks batch upgrades at the intended rate and refresh only once per batch', t => {
    let purchases = 0;
    const batches = [];
    const { press, tick } = setup(t, () => { purchases++; return true; }, {
        onPurchased: count => batches.push(count)
    });
    press();
    for (let step = 0; step < 20; step++) tick(20);
    const before = purchases;
    const notifications = batches.length;
    for (let step = 0; step < 50; step++) tick(20);
    assert.equal(purchases - before, 200, 'Browser callbacks should not limit purchases to one per tick');
    assert.equal(batches.length - notifications, 50, 'Refresh UI and saves once per batch');
    assert.equal(batches.reduce((sum, count) => sum + count, 0), purchases);
    const beforePause = purchases;
    tick(5000);
    assert.ok(purchases - beforePause <= 16, 'A stalled tab must not spend thousands of missed upgrades');
    document.dispatchEvent(event('pointerup', { pointerId: 7 }));
    const stopped = purchases;
    tick(1000);
    assert.equal(purchases, stopped);
});

test('a batch stops at the first unaffordable upgrade and still reports its successful purchases', t => {
    let purchases = 0;
    let remaining = 1000;
    const batches = [];
    const { press, tick } = setup(t, () => {
        if (!remaining) return false;
        remaining--;
        purchases++;
        return true;
    }, { onPurchased: count => batches.push(count) });
    press();
    for (let step = 0; step < 25; step++) tick(20);
    remaining = 2;
    const before = purchases;
    tick(20);
    assert.equal(purchases - before, 2);
    assert.equal(batches.at(-1), 2);
    remaining = 1000;
    tick(1000);
    assert.equal(purchases, before + 2, 'New money does not resume a completed hold');
});

test('leaving, cancellation, losing focus, hidden tabs, manual stop, and destruction end a hold', t => {
    let purchases = 0;
    const { button, hold, press, tick } = setup(t, () => { purchases++; return true; });
    const cancelActions = [
        () => button.dispatchEvent(event('pointerleave')),
        () => document.dispatchEvent(event('pointercancel', { pointerId: 7 })),
        () => button.dispatchEvent(event('blur')),
        () => { document.hidden = true; document.dispatchEvent(event('visibilitychange')); document.hidden = false; },
        () => hold.stop(),
        () => hold.destroy()
    ];
    for (const cancel of cancelActions) {
        press();
        const before = purchases;
        cancel();
        tick(1000);
        assert.equal(purchases, before);
    }
    press();
    assert.equal(purchases, cancelActions.length, 'Destroyed controls cannot buy again');
});

test('touch and keyboard holds stop at the upgrade limit and ignore secondary pointers', t => {
    let purchases = 0;
    let button;
    const controls = setup(t, () => {
        purchases++;
        button.disabled = purchases >= 3;
        return true;
    });
    button = controls.button;
    button.dispatchEvent(event('pointerdown', { button: 2, pointerId: 2 }));
    button.dispatchEvent(event('pointerdown', { button: 0, pointerId: 3, isPrimary: false }));
    assert.equal(purchases, 0);
    button.dispatchEvent(event('pointerdown', { button: 0, pointerId: 4, isPrimary: true, pointerType: 'touch' }));
    document.dispatchEvent(event('pointerup', { pointerId: 4 }));
    button.dispatchEvent(event('click', { detail: 0, pointerType: 'touch' }));
    assert.equal(purchases, 1);
    button.dispatchEvent(event('keydown', { key: ' ', repeat: false }));
    button.dispatchEvent(event('keydown', { key: ' ', repeat: true }));
    controls.tick(350);
    controls.tick(1000);
    assert.equal(purchases, 3);
});
