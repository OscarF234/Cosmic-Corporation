import test from 'node:test';
import assert from 'node:assert/strict';
import { site } from '../src/game/data/site.js';
import { getParkingSpots } from '../src/game/data/parking.js';
import { createWarehouseLayout } from '../src/game/data/warehouse.js';
import { BusinessSimulation } from '../src/game/simulation/BusinessSimulation.js';
import { ParkingTraffic, carsOverlap } from '../src/game/simulation/ParkingTraffic.js';

const createSimulation = () => new BusinessSimulation(site,
    createWarehouseLayout(site.warehouse.width, site.warehouse.height));

test('two-store mall keeps its central entrance aligned with a matching-width lot supporting a full rush', () => {
    assert.equal(site.parking.width, site.warehouse.width);
    assert.ok(site.parking.y > site.warehouse.y + site.warehouse.height);
    assert.equal(site.parking.x + site.parking.width / 2, site.warehouse.x + site.warehouse.width / 2);
    assert.equal(getParkingSpots(site).length, 24);
    assert.ok(site.view.y + site.view.height >= site.parking.y + site.parking.height,
        'Opening frame includes the mall and its parking connection');
    for (const spot of getParkingSpots(site)) {
        assert.ok(spot.x >= site.parking.x && spot.x + spot.width <= site.parking.x + site.parking.width);
        assert.ok(spot.y >= site.parking.y && spot.y + spot.height <= site.parking.y + site.parking.height);
        const sidewalkPoint = spot.route.find(point => point.y === site.sidewalk.y + site.sidewalk.height - 6);
        assert.ok(sidewalkPoint.x >= site.sidewalk.x && sidewalkPoint.x <= site.sidewalk.x + site.sidewalk.width,
            'Every parking bay should lead onto pavement rather than grass');
    }
});

test('an arriving car parks before its shopper appears, waits for them, then drives off', () => {
    const simulation = createSimulation();
    simulation.spawnTimer = Infinity;
    const car = simulation.traffic.createCar();
    assert.equal(car.state, 'arriving');
    assert.equal(car.customerId, null);
    for (let frame = 0; frame < 30 * 30 && car.state === 'arriving'; frame++) {
        assert.ok(!simulation.customers.some(customer => customer.carId === car.id));
        simulation.update(1 / 30);
    }
    assert.equal(car.state, 'parked');
    assert.equal(car.x, car.spot.center.x);
    assert.equal(car.y, car.spot.center.y);
    const shopper = simulation.customers.find(customer => customer.carId === car.id);
    assert.ok(shopper);
    for (let frame = 0; frame < 180 * 30 && shopper.state !== 'gone'; frame++) {
        assert.equal(car.state, 'parked');
        simulation.update(1 / 30);
    }
    assert.equal(shopper.state, 'gone');
    assert.ok(shopper.hasPaid);
    assert.equal(car.state, 'departing');
    for (let frame = 0; frame < 30 * 30 && car.state !== 'gone'; frame++) simulation.update(1 / 30);
    assert.equal(car.state, 'gone');
    assert.ok(!simulation.traffic.cars.includes(car));
});

test('a car leaving in the opposite road lane does not cancel a scheduled arrival', () => {
    const traffic = new ParkingTraffic(site, getParkingSpots(site));
    const departing = traffic.createCar(true);
    Object.assign(departing, { state: 'departing', x: site.width + 40,
        y: site.road.y + site.road.height - 14 });
    const arriving = traffic.createCar();
    assert.ok(arriving);
    assert.equal(carsOverlap(arriving, departing, 3), false);
    assert.equal(traffic.createCar(), null, 'The same inbound lane still reserves space safely');
});

test('traffic keeps moving for fifteen minutes without overlapping or sharing parking spaces', () => {
    const simulation = createSimulation();
    let previousTrips = 0;
    for (let frame = 0; frame < 900 * 30; frame++) {
        simulation.update(1 / 30);
        const cars = simulation.traffic.cars;
        assert.ok(cars.length <= 24);
        assert.equal(new Set(cars.map(car => car.spot.id)).size, cars.length);
        for (const [index, car] of cars.entries()) {
            for (const other of cars.slice(index + 1)) assert.equal(carsOverlap(car, other), false);
            const shopper = simulation.customers.find(customer => customer.carId === car.id);
            if (car.state === 'parked') assert.ok(shopper);
            else assert.equal(shopper, undefined);
        }
        for (const customer of simulation.customers) {
            assert.ok(cars.some(car => car.id === customer.carId && car.state === 'parked'));
        }
        if (frame > 120 * 30 && frame % (60 * 30) === 0) {
            assert.ok(simulation.traffic.completedTrips > previousTrips, 'Traffic stopped completing trips');
            previousTrips = simulation.traffic.completedTrips;
        }
    }
    assert.ok(simulation.sales >= 40);
    assert.ok(simulation.traffic.completedTrips >= 39);
});

test('cars wait for pedestrians and parking reservations survive until departure completes', () => {
    const traffic = new ParkingTraffic(site, getParkingSpots(site));
    const car = traffic.createCar();
    const start = { x: car.x, y: car.y };
    traffic.update(0.1, [{ x: car.x - 20, y: car.y }]);
    assert.equal(car.x, start.x);
    assert.equal(car.y, start.y);
    traffic.update(0.1);
    assert.ok(car.x < start.x);

    const full = new ParkingTraffic(site, getParkingSpots(site));
    for (let index = 0; index < 24; index++) assert.ok(full.createCar(true));
    assert.equal(full.createCar(), null);
    const leaving = full.cars[0];
    full.depart(leaving.id);
    assert.equal(full.createCar(), null);
    for (let frame = 0; frame < 30 * 30 && leaving.state !== 'gone'; frame++) full.update(1 / 30);
    assert.equal(leaving.state, 'gone');
    assert.ok(full.createCar());
});
