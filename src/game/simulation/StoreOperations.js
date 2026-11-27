import { setWalkingRoute, followWalkingRoute } from './movement.js';
import { createWarehouseNavigation } from './Navigation.js';

export const SHELF_CAPACITY = 14;
export const RESTOCK_BATCH = 6;

// Staff jobs and inventory remain plain data, independent of Phaser and the UI.
export class StoreOperations {
    constructor(layout, world, { employeeIdStart = 1000, stockerOffsets = [26, 50] } = {}) {
        this.layout = layout;
        this.employeeIdStart = employeeIdStart;
        this.world = world;
        this.shelf = layout.shelf;
        this.inventory = { capacity: SHELF_CAPACITY, apples: SHELF_CAPACITY, taken: 0, delivered: 0 };
        this.employees = [];
        this.cashiers = layout.checkoutStations.map(station => this.createEmployee('cashier', station.cashier));
        this.cashiers.forEach(person => { person.headingX = 1; person.headingY = 0; });
        this.servers = [];
        this.addServer(layout.appleLanes[0]);
        this.stockers = stockerOffsets.map(offset => this.createEmployee('stocker', {
            x: layout.rooms.storage.x + offset, y: layout.rooms.storage.y + 52
        }));
        const storage = layout.rooms.storage;
        const supplyY = storage.y + 44;
        this.supplyPoint = world(storage.x + 26, supplyY);
        this.refreshNavigation();
    }

    refreshNavigation() {
        this.navigation = createWarehouseNavigation(this.layout, this.world, true);
        const delivery = this.world(this.shelf.x + this.shelf.width / 2, this.shelf.y - 9);
        this.deliveryRoute = [this.supplyPoint, ...this.navigation.findPath(this.supplyPoint, delivery)];
        for (const worker of this.stockers) {
            const target = worker.state === 'toShelf' ? delivery : worker.state === 'toSupplies'
                ? this.supplyPoint : worker.state === 'returning' ? worker.home : null;
            if (target) setWalkingRoute(worker, this.navigation.findPath(worker, target));
        }
    }

    createEmployee(role, position) {
        const point = this.world(position.x, position.y);
        const person = {
            id: this.employeeIdStart + this.employees.length, role, department: this.shelf.type ?? 'fruit', ...point, home: point,
            speed: 58, currentSpeed: 0, walking: false, walkTime: 0,
            headingX: role === 'server' ? 1 : 0, headingY: role === 'cashier' ? -1 : 0,
            working: false, workTime: 0, state: 'idle', carriedApples: 0, reserved: 0
        };
        this.employees.push(person);
        return person;
    }

    addServer(lane) {
        const horizontal = this.shelf.horizontal;
        const server = this.createEmployee('server', horizontal
            ? { x: lane.x, y: this.shelf.y - 10 } : { x: this.shelf.x - 10, y: lane.y });
        server.headingX = horizontal ? 0 : 1;
        server.headingY = horizontal ? 1 : 0;
        this.servers.push(server);
    }

    addCashier(station) {
        const person = this.createEmployee('cashier', station.cashier);
        person.headingX = 1;
        person.headingY = 0;
        this.cashiers.push(person);
    }

    takeApple() {
        if (this.inventory.apples <= 0) return false;
        this.inventory.apples--;
        this.inventory.taken++;
        return true;
    }

    update(seconds, checkouts, serving) {
        this.cashiers.forEach((person, index) => { person.working = checkouts[index].activeCustomerId !== null; });
        this.servers.forEach((person, index) => { person.working = serving[index]; });
        for (const employee of this.employees) {
            employee.walking = false;
            employee.workTime += seconds;
        }
        for (const worker of this.stockers) {
            worker.working = worker.state === 'loading' || worker.state === 'restocking';
            if (worker.state === 'idle') {
                const reserved = this.stockers.reduce((total, person) => total + person.reserved, 0);
                const needed = this.inventory.capacity - this.inventory.apples - reserved;
                // Refill even one missing apple; other workers' deliveries are already covered.
                if (needed > 0) {
                    worker.reserved = Math.min(RESTOCK_BATCH, needed);
                    worker.state = 'toSupplies';
                    setWalkingRoute(worker, this.navigation.findPath(worker, this.supplyPoint));
                }
            } else if (worker.state === 'toSupplies' && followWalkingRoute(worker, seconds)) {
                worker.state = 'loading';
                worker.wait = 0.9;
            } else if (worker.state === 'loading') {
                worker.wait -= seconds;
                if (worker.wait <= 0) {
                    worker.carriedApples = worker.reserved;
                    worker.state = 'toShelf';
                    setWalkingRoute(worker, this.deliveryRoute.slice(1));
                }
            } else if (worker.state === 'toShelf' && followWalkingRoute(worker, seconds)) {
                worker.state = 'restocking';
                worker.wait = 1.2;
            } else if (worker.state === 'restocking') {
                worker.wait -= seconds;
                if (worker.wait <= 0) {
                    const delivered = Math.min(worker.carriedApples, this.inventory.capacity - this.inventory.apples);
                    this.inventory.apples += delivered;
                    this.inventory.delivered += delivered;
                    worker.carriedApples = 0;
                    worker.reserved = 0;
                    worker.state = 'returning';
                    setWalkingRoute(worker, this.navigation.findPath(worker, worker.home));
                }
            } else if (worker.state === 'returning' && followWalkingRoute(worker, seconds)) {
                worker.state = 'idle';
            }
        }
    }
}
