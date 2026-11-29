import test from 'node:test';
import assert from 'node:assert/strict';
import { CosmicSimulation } from '../src/cosmic/simulation.js';
import { purchaseAlerts } from '../src/cosmic/purchaseAlerts.js';
import { ownDepartment } from './helpers/cosmic-fixtures.js';

test('purchase alerts follow cash, product prerequisites and map discovery', () => {
    const simulation = new CosmicSimulation();
    simulation.money = 0;
    assert.equal(purchaseAlerts(simulation).planets.venus.any, false);
    simulation.money = 3;
    assert.equal(purchaseAlerts(simulation).planets.venus.departments.fruit, true);
    simulation.money = 1e30;
    let alerts = purchaseAlerts(simulation);
    assert.equal(alerts.planets.venus.departments.bakery, false, 'Cash alone does not unlock bakery');
    assert.equal(alerts.planets.mars.any, false, 'Cash alone does not qualify for Mars');
    assert.equal(alerts.planets.europa.any, false, 'Hidden planets have no badge');
    simulation.planets.venus.departments.fruit.value = 25;
    assert.equal(purchaseAlerts(simulation).planets.venus.departments.bakery, true);
    ownDepartment(simulation, 'venus', 'bakery');
    simulation.planets.venus.departments.bakery.value = 75;
    simulation.planets.venus.departments.fruit.value = 100;
    simulation.planets.venus.transport = 5;
    alerts = purchaseAlerts(simulation);
    assert.equal(alerts.planets.mars.unlock, true);
    assert.equal(alerts.planets.aurora.any, false);
});

test('completed departments and logistics do not keep a planet badge permanently on', () => {
    const simulation = new CosmicSimulation();
    simulation.money = 1e60;
    for (const id of ['fruit', 'bakery', 'clothing']) {
        ownDepartment(simulation, 'venus', id);
        simulation.buyUpgrade('venus', id, 'value', 'max');
        simulation.buyUpgrade('venus', id, 'speed', 'max');
    }
    simulation.buyUpgrade('venus', null, 'transport', 'max');
    simulation.buyUpgrade('venus', null, 'engine', 'max');
    assert.equal(purchaseAlerts(simulation).planets.venus.any, false);
    simulation.planets.venus.engine--;
    assert.equal(purchaseAlerts(simulation).planets.venus.any, true);
});

test('older departments can take the lead with a discovery, then lose it to the next advanced product', () => {
    const simulation = new CosmicSimulation();
    // Compare equal throughput: actual manufactured unit values determine which
    // collection is currently strongest, including automatic product bonuses.
    const value = (id, level) => simulation.product('venus', id, level).price;
    assert.ok(value('bakery', 75) > value('fruit', 100));
    assert.ok(value('fruit', 150) > value('bakery', 75));
    assert.ok(value('bakery', 100) > value('fruit', 150));
    const meat = level => simulation.product('mars', 'meat', level).price;
    assert.ok(meat(75) > value('bakery', 100));
    assert.ok(value('fruit', 300) > meat(75));
    assert.ok(meat(150) > value('fruit', 300));
});
