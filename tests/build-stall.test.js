import test from 'node:test';
import assert from 'node:assert/strict';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { fixtureAt } from '../src/game/ui/fixtureInteractions.js';

const createSimulation = () => new BusinessSimulation(site, createWarehouseLayout(site.warehouse.width, site.warehouse.height));

test('build costs money once and opens a staffed, stocked, clickable meat counter above and right of the fruit', () => {
    const simulation = createSimulation();
    const { layout } = simulation;
    const point = { x: layout.meatShelf.x + 20, y: layout.meatShelf.y + 30 };
    assert.equal(fixtureAt(layout, point), null);
    assert.equal(simulation.buildSecondStall(), false);
    simulation.money = 150;
    assert.equal(simulation.buildSecondStall(), true);
    assert.equal(simulation.money, 50);
    assert.equal(simulation.buildSecondStall(), false);
    assert.equal(simulation.money, 50);
    assert.equal(layout.shelves.length, 2);
    assert.ok(layout.meatShelf.x > layout.shelf.x);
    assert.ok(layout.meatShelf.width > layout.meatShelf.height);
    assert.ok(layout.meatShelf.y < layout.shelf.y);
    assert.equal(fixtureAt(layout, point), 'meat');
    const server = simulation.stalls[1].operations.servers[0];
    assert.equal(fixtureAt(layout, { x: server.x - site.warehouse.x, y: server.y - site.warehouse.y - 12 }), 'meat');
    assert.equal(simulation.getProduct(1).price, 10);
    assert.equal(simulation.getProduct(1).name, 'Chicken Breast');
    assert.equal(simulation.stalls[1].operations.inventory.apples, 14);
    assert.equal(simulation.stalls[1].operations.servers.length, 1);
    assert.equal(simulation.stalls[1].operations.stockers.length, 2);
    assert.equal(new Set(simulation.employees.map(person => person.id)).size, simulation.employees.length);
    assert.ok(simulation.navigation.rawObstacles.some(rect => rect.y === site.warehouse.y + layout.meatShelf.y));
});

test('fruit and meat stalls own their products, processing speed, workers, stock, and permanent sale bonus', () => {
    const simulation = createSimulation();
    simulation.money = 2000;
    simulation.buildSecondStall();
    simulation.buyUpgrade('product');
    assert.equal(simulation.getProduct().price, 7);
    assert.equal(simulation.getProduct(1).price, 10);
    assert.equal(simulation.getProduct(1).name, 'Chicken Breast');
    simulation.buyUpgrade('product', 1);
    assert.equal(simulation.getProduct(1).price, 14);
    assert.equal(simulation.getProduct().price, 7);
    simulation.buyUpgrade('servers', 1);
    assert.equal(simulation.serviceSeconds('servers'), 1.2);
    assert.equal(simulation.serviceSeconds('servers', undefined, 1), 1.2 * 0.85);
    simulation.buyUpgrade('workers', 1);
    assert.equal(simulation.operations.servers.length, 1);
    assert.equal(simulation.stalls[1].operations.servers.length, 2);
    assert.deepEqual(simulation.appleLanes.map(lane => lane.stallIndex), [0, 1, 1]);
    simulation.stalls[1].operations.takeApple();
    assert.equal(simulation.operations.inventory.apples, 14);
    assert.equal(simulation.stalls[1].operations.inventory.apples, 13);
    assert.equal(simulation.getProduct(1, 10).price, simulation.getProduct(0, 10).price * 2);
});

test('meat keeps its doubled pickup value until its own cashier pays it once', () => {
    const simulation = createSimulation();
    simulation.money = 1000;
    simulation.buildSecondStall();
    simulation.spawnTimer = Infinity;
    const customer = simulation.customers[0];
    Object.assign(customer, simulation.appleQueuePosition(0, 1), { appleLane: 1, state: 'shopping', wait: 0 });
    simulation.appleLanes[1].queue = [customer.id];
    simulation.checkouts[1].queue = simulation.checkouts[1].slots.map((_, index) => 100 + index);
    simulation.update(0.05);
    assert.equal(customer.product.price, 10);
    assert.equal(simulation.stalls[1].operations.inventory.taken, 1);
    assert.equal(simulation.operations.inventory.taken, 0);
    simulation.buyUpgrade('product', 1);
    const balance = simulation.money;
    simulation.checkouts[1].queue = [];
    for (let frame = 0; frame < 1800 && !customer.hasPaid; frame++) simulation.update(1 / 30);
    assert.equal(customer.hasPaid, true);
    assert.equal(simulation.money, balance + 10);
    assert.equal(simulation.sales, 1);
    assert.equal(simulation.drainSaleEvents()[0].amount, 10);
});

test('a rush visits both stalls, restocks both shelves, and clears without crossing fixtures', () => {
    const simulation = createSimulation();
    simulation.money = 1000;
    simulation.buildSecondStall();
    simulation.buyUpgrade('workers');
    simulation.buyUpgrade('workers', 1);
    simulation.money = 0;
    simulation.spawnTimer = Infinity;
    while (simulation.customers.length < 24) simulation.spawnCustomer();
    for (const customer of simulation.customers) {
        Object.assign(customer, simulation.doorInside);
        simulation.setRoute(customer, []);
    }
    const { layout } = simulation;
    const obstacles = [...layout.walls, ...layout.shelves, ...layout.cashiers, layout.rooms.storage];
    for (let frame = 0; frame < 240 * 30; frame++) {
        simulation.update(1 / 30);
        for (const customer of simulation.customers) {
            const x = customer.x - site.warehouse.x, y = customer.y - site.warehouse.y;
            assert.ok(!obstacles.some(rect => x > rect.x && x < rect.x + rect.width
                && y > rect.y && y < rect.y + rect.height), 'Shopper crossed a fixture');
        }
        for (const stall of simulation.stalls) {
            const stock = stall.operations.inventory;
            assert.equal(stock.apples, 14 + stock.delivered - stock.taken);
        }
    }
    assert.equal(simulation.sales, 24);
    assert.equal(simulation.money, 180);
    assert.deepEqual(simulation.stalls.map(stall => stall.operations.inventory.taken), [12, 12]);
    assert.ok(simulation.stalls.every(stall => stall.operations.inventory.delivered > 0));
    assert.ok(simulation.appleLanes.every(lane => lane.queue.length === 0));
});
