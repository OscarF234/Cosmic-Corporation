import test from 'node:test';
import assert from 'node:assert/strict';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { site } from '../src/game/data/site.js';
import { fixtureAt } from '../src/game/ui/fixtureInteractions.js';
import { meats } from '../src/game/data/meats.js';
import { fruits, productAtLevel } from '../src/game/data/products.js';

test('all fifty meats follow the requested order and round unlock levels multiply payouts', () => {
    const expected = 'Chicken Breast|Pork Chop|Ground Beef|Bacon|Turkey|Beef Steak|Lamb Chop|Ham|Beef Brisket|Wagyu Beef|Duck Breast|Venison|Bison Steak|Wild Boar|Rabbit|Ostrich Steak|Alligator Meat|Kangaroo Steak|Mystery Meat|Golden Wagyu|Dodo Drumstick|Bigfoot Bites|Mammoth Steak|Sabertooth Steak|Triceratops Ribs|Velociraptor Nuggets|Pterodactyl Wings|Brontosaurus Steak|T-Rex Steak|T-Rex Ribs|Giant Scorpion|Wyvern Wings|Griffin Steak|Pegasus Steak|Unicorn Steak|Minotaur Steak|Basilisk Fillet|Chimera Chops|Phoenix Wings|Dragon Steak|Hydra Ribs|Kraken Calamari|Cerberus Steak|Thunderbird Wings|Behemoth Brisket|Leviathan Fillet|Fenrir Steak|J\u00f6rmungandr Steak|Celestial Dragon Steak|Primordial Beast Steak'.split('|');
    assert.deepEqual(meats.map(product => product.name), expected);
    assert.equal(new Set(meats.map(product => product.id)).size, 50);
    assert.deepEqual(meats.map(product => product.unlockLevel), fruits.map(product => product.unlockLevel));
    for (const catalog of [fruits, meats]) {
        for (const product of catalog.slice(1)) {
            assert.equal(product.unlockLevel % 5, 0);
            assert.equal(productAtLevel(product.unlockLevel, catalog).id, product.id);
            assert.equal(productAtLevel(product.unlockLevel, catalog).price,
                productAtLevel(product.unlockLevel - 1, catalog).price * 2);
        }
    }
});

test('fruit, horizontal meat, and four cashiers serve a rush, restock, and keep their independent upgrades', () => {
    const layout = createWarehouseLayout(site.warehouse.width, site.warehouse.height);
    const simulation = new BusinessSimulation(site, layout);
    simulation.money = 100_000;
    const firstCheckout = simulation.checkouts[0];
    const firstShopper = simulation.customers[0];
    while (simulation.buildStall()) { /* Build each available stall. */ }
    while (simulation.buildCashier()) { /* Build each available checkout. */ }
    assert.equal(simulation.stalls.length, 2);
    assert.equal(simulation.cashiersBuilt, 4);
    assert.equal(simulation.checkouts.length, 5, 'Primal Cuts includes its own checkout');
    assert.equal(simulation.checkouts[0], firstCheckout);
    assert.equal(simulation.customers[0], firstShopper);
    const balance = simulation.money;
    assert.equal(simulation.buildStall(), false);
    assert.equal(simulation.buildCashier(), false);
    assert.equal(simulation.money, balance);

    simulation.stalls.forEach((stall, index) => {
        assert.equal(fixtureAt(layout, stall.operations.shelf), index ? 'meat' : 'apple');
        assert.equal(simulation.getProduct(index).price, 5 * (index + 1));
        assert.equal(simulation.buyUpgrade('workers', index), true);
        // Missing stock starts restocking jobs even when shoppers spread across departments.
        stall.operations.takeApple();
    });
    simulation.buyUpgrade('product', 1);
    assert.deepEqual(simulation.stalls.map(stall => stall.upgradeLevels.product), [1, 2]);
    assert.equal(new Set(simulation.employees.map(person => person.id)).size, simulation.employees.length);
    simulation.spawnTimer = Infinity;
    simulation.money = 0;
    while (simulation.customers.length < 24) simulation.spawnCustomer();
    for (const customer of simulation.customers) {
        Object.assign(customer, simulation.doorInside);
        simulation.setRoute(customer, []);
    }
    const used = new Set();
    const obstacles = [...layout.walls, ...layout.shelves, ...layout.cashiers];
    for (let frame = 0; frame < 240 * 30; frame++) {
        simulation.update(1 / 30);
        for (const customer of simulation.customers) {
            if (customer.product) {
                const catalog = simulation.stalls[simulation.appleLanes[customer.appleLane].stallIndex].catalog;
                assert.ok(catalog.some(product => product.id === customer.product.id));
            }
            if (customer.state === 'checkingOut') used.add(customer.checkout);
            const x = customer.x - site.warehouse.x, y = customer.y - site.warehouse.y;
            assert.ok(!obstacles.some(rect => x > rect.x && x < rect.x + rect.width
                && y > rect.y && y < rect.y + rect.height), 'Shopper crossed shop furniture');
        }
        for (const stall of simulation.stalls) {
            const stock = stall.operations.inventory;
            assert.equal(stock.apples, 14 + stock.delivered - stock.taken);
        }
    }
    assert.equal(simulation.sales, 24);
    assert.deepEqual(simulation.stalls.map(stall => stall.operations.inventory.taken), [13, 13]);
    assert.ok(used.size >= 3, 'Additional checkouts should serve real shoppers');
    assert.ok(simulation.stalls.every(stall => stall.operations.inventory.taken >= 5));
    assert.ok(simulation.stalls.every(stall => stall.operations.inventory.apples === 14));
    assert.ok(simulation.stalls.every(stall => stall.operations.inventory.delivered > 0));
    assert.ok(simulation.appleLanes.every(lane => lane.queue.length === 0));
    assert.ok(simulation.checkouts.every(checkout => checkout.queue.length === 0));
});
