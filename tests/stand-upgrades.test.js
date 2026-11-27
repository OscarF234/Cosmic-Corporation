import test from 'node:test';
import assert from 'node:assert/strict';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { fruits, MAX_PRODUCT_LEVEL, productAtLevel, fruitProgress } from '../src/game/data/products.js';

const layout = createWarehouseLayout(site.warehouse.width, site.warehouse.height);
const createSimulation = () => new BusinessSimulation(site, layout);

test('product starts at level one, increases sale value, and evolves into a banana at five', () => {
    const simulation = createSimulation();
    assert.equal(simulation.upgradeLevels.product, 1);
    assert.equal(simulation.getProduct().id, 'apple');
    assert.equal(simulation.getProduct().price, 5);
    assert.equal(simulation.getUpgrades().find(upgrade => upgrade.id === 'product').cost, 8);
    assert.equal(simulation.buyUpgrade('product'), false);
    simulation.money = 1000;
    for (let level = 2; level <= 5; level++) {
        const cost = simulation.getUpgrades().find(upgrade => upgrade.id === 'product').cost;
        const before = simulation.money;
        assert.equal(simulation.buyUpgrade('product'), true);
        assert.equal(simulation.money, before - cost);
        assert.equal(simulation.upgradeLevels.product, level);
        assert.equal(simulation.getProduct().id, level < 5 ? 'apple' : 'banana');
        assert.equal(simulation.getProduct().price, level < 5 ? 5 + (level - 1) * 2 : 22);
    }
    simulation.money = 200;
    assert.equal(simulation.buyUpgrade('product'), true, 'Product upgrades continue beyond the first discovery');
    assert.equal(simulation.getProduct().price, 26);
    assert.equal(simulation.operations.inventory.apples, 14, 'Evolution keeps the filled shelf');
});

test('collected fruit keeps its sale value across evolution and new shoppers buy bananas', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    simulation.upgradeLevels.product = 4;
    simulation.money = 1000;
    const checkout = simulation.checkouts[0];
    const first = simulation.customers[0];
    Object.assign(first, simulation.appleQueuePosition(0), { state: 'shopping', wait: 0 });
    simulation.appleLanes[0].queue = [first.id];
    checkout.queue = checkout.slots.map((_, index) => 100 + index);
    simulation.update(0.05);
    assert.equal(first.product.id, 'apple');
    assert.equal(first.product.price, 11);
    simulation.buyUpgrade('product');
    const balance = simulation.money;
    checkout.queue = [];
    for (let frame = 0; frame < 900 && !first.hasPaid; frame++) simulation.update(1 / 30);
    assert.equal(first.hasPaid, true);
    assert.equal(simulation.money, balance + 11);
    assert.equal(simulation.drainSaleEvents()[0].amount, 11);
    simulation.spawnCustomer();
    const second = simulation.customers.at(-1);
    Object.assign(second, simulation.appleQueuePosition(0), { state: 'shopping', wait: 0 });
    simulation.appleLanes[0].queue = [second.id];
    simulation.update(0.05);
    assert.equal(second.product.id, 'banana');
    assert.equal(second.product.price, 22);
    for (let frame = 0; frame < 900 && !second.hasPaid; frame++) simulation.update(1 / 30);
    assert.equal(second.hasPaid, true);
    assert.equal(simulation.money, balance + 33);
    assert.equal(simulation.drainSaleEvents()[0].amount, 22);
});

test('all 50 fruits unlock in the requested order with increasing payouts and a safe final cap', () => {
    const expected = 'Apple|Banana|Orange|Strawberry|Blueberry|Watermelon|Pineapple|Mango|Cherry|Peach|Kiwi|Grape|Dragon Fruit|Pomegranate|Starfruit|Passion Fruit|Lychee|Durian|Golden Apple|Ruby Cherry|Crystal Grape|Rainbow Melon|Frostberry|Honey Peach|Moonberry|Sunfruit|Silver Pear|Giant Strawberry|Emerald Kiwi|Royal Pineapple|Electric Lemon|Bubblegum Grape|Glowing Raspberry|Cotton Candy Melon|Jelly Orange|Cloudberry|Mystery Mango|Prism Apple|Sparkling Peach|Midnight Plum|Floating Banana|Starlight Strawberry|Phoenix Peach|Aurora Berry|Crystal Dragon Fruit|Lunar Lychee|Meteor Melon|Enchanted Fig|Dreamfruit|Celestial Cherry'.split('|');
    assert.deepEqual(fruits.map(fruit => fruit.name), expected);
    assert.equal(new Set(fruits.map(fruit => fruit.id)).size, 50);
    assert.equal(fruitProgress(1).fraction, 0);
    assert.equal(fruitProgress(4).fraction, 3 / 4);
    assert.equal(fruitProgress(5).fraction, 0);
    assert.equal(fruitProgress(7).fraction, 2 / 5);
    assert.equal(fruitProgress(10).next.name, 'Strawberry');
    assert.deepEqual(fruits.slice(0, 6).map(fruit => fruit.unlockLevel), [1, 5, 10, 20, 30, 50]);
    assert.equal(fruits[15].unlockLevel - fruits[14].unlockLevel, 100);
    assert.equal(fruits[30].unlockLevel - fruits[29].unlockLevel, 150);
    assert.equal(fruits[49].unlockLevel - fruits[48].unlockLevel, 200);
    const simulation = createSimulation();
    simulation.money = 10_000_000_000;
    for (let level = 2; level <= MAX_PRODUCT_LEVEL; level++) {
        const before = simulation.getProduct();
        assert.equal(simulation.buyUpgrade('product'), true);
        assert.ok(simulation.getProduct().price > before.price);
    }
    for (const fruit of fruits) {
        assert.equal(productAtLevel(fruit.unlockLevel).id, fruit.id);
        assert.ok(fruit.description.length > 0);
        if (fruit.unlockLevel > 1) {
            const previous = productAtLevel(fruit.unlockLevel - 1);
            assert.notEqual(previous.id, fruit.id);
            assert.equal(productAtLevel(fruit.unlockLevel).price, previous.price * 2, 'Every new fruit doubles the actual payout');
            assert.equal(fruit.multiplier, previous.multiplier * 2);
        }
    }
    assert.equal(simulation.getProduct().name, 'Celestial Cherry');
    assert.equal(fruitProgress(MAX_PRODUCT_LEVEL).fraction, 1);
    assert.equal(fruitProgress(MAX_PRODUCT_LEVEL).next, null);
    assert.equal(productAtLevel(MAX_PRODUCT_LEVEL + 1).name, 'Celestial Cherry');
    const balance = simulation.money;
    assert.equal(simulation.buyUpgrade('product'), false);
    assert.equal(simulation.money, balance);
});

test('hiring balances waiting shoppers into a real second line without interrupting service', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    while (simulation.customers.length < 6) simulation.spawnCustomer();
    const first = simulation.appleLanes[0];
    first.queue = simulation.customers.map(customer => customer.id);
    for (const [index, customer] of simulation.customers.entries()) {
        Object.assign(customer, simulation.appleQueuePosition(index), { state: 'appleQueued' });
    }
    const active = simulation.customers[0];
    Object.assign(active, { state: 'shopping', wait: 0.8, service: 'apples' });
    simulation.money = 120;
    assert.equal(simulation.buyUpgrade('workers'), true);
    assert.equal(simulation.money, 0);
    assert.equal(simulation.operations.servers.length, 2);
    assert.equal(simulation.appleLanes.length, 2);
    assert.deepEqual(simulation.appleLanes.map(lane => lane.queue.length), [3, 3]);
    assert.equal(active.state, 'shopping');
    assert.equal(active.wait, 0.8);
    assert.equal(active.appleLane, 0);
    assert.equal(new Set(simulation.appleLanes.flatMap(lane => lane.queue)).size, 6);
    const server = simulation.operations.servers[1];
    assert.equal(server.x, simulation.appleLanes[1].x);
    assert.ok(server.y < site.warehouse.y + layout.shelf.y);
    assert.ok(simulation.staffObstacles.some(obstacle => obstacle.x === server.x - 4 && obstacle.y === server.y - 4));
    assert.equal(simulation.buyUpgrade('workers'), false);
});

test('two servers share the last fruit safely and use the processing speed upgrade', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    simulation.money = 160;
    simulation.buyUpgrade('workers');
    simulation.buyUpgrade('servers');
    simulation.spawnCustomer();
    simulation.operations.inventory.apples = 1;
    for (const [index, customer] of simulation.customers.entries()) {
        Object.assign(customer, simulation.appleQueuePosition(0, index), { state: 'appleQueued', appleLane: index });
        simulation.appleLanes[index].queue = [customer.id];
    }
    simulation.update(0.05);
    assert.ok(simulation.customers.every(customer => customer.serviceDuration === 1.2 * 0.85));
    for (const customer of simulation.customers) customer.wait = 0;
    simulation.update(0.05);
    assert.equal(simulation.customers.filter(customer => customer.hasApple).length, 1);
    assert.equal(simulation.operations.inventory.taken, 1);
    assert.equal(simulation.operations.inventory.apples, 0);
    assert.equal(simulation.customers[1].serviceProgress, 0);
});

test('two staffed lines serve simultaneously and a rush clears without crossing fixtures', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    simulation.money = 120;
    simulation.buyUpgrade('workers');
    while (simulation.customers.length < 24) simulation.spawnCustomer();
    for (const customer of simulation.customers) {
        Object.assign(customer, simulation.doorInside);
        simulation.setRoute(customer, []);
    }
    simulation.update(0.05);
    assert.deepEqual(simulation.appleLanes.map(lane => lane.queue.length), [12, 12]);
    const obstacles = [...layout.walls, layout.shelf, ...layout.cashiers, layout.rooms.storage];
    let simultaneous = false;
    for (let frame = 0; frame < 180 * 30; frame++) {
        simulation.update(1 / 30);
        simultaneous ||= simulation.operations.servers.every(server => server.working);
        for (const customer of simulation.customers) {
            const x = customer.x - site.warehouse.x, y = customer.y - site.warehouse.y;
            assert.ok(!obstacles.some(rect => x > rect.x && x < rect.x + rect.width
                && y > rect.y && y < rect.y + rect.height), 'Shopper crossed a fixture');
        }
        const stock = simulation.operations.inventory;
        assert.equal(stock.apples, 14 + stock.delivered - stock.taken);
    }
    assert.equal(simultaneous, true);
    assert.equal(simulation.sales, 24);
    assert.equal(simulation.money, 120);
    assert.ok(simulation.appleLanes.every(lane => lane.queue.length === 0));
});
