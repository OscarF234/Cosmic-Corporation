import { getParkingSpots } from '../data/parking.js';
import { setWalkingRoute, followWalkingRoute } from './movement.js';
import { StoreOperations } from './StoreOperations.js';
import { upgrades, upgradeCost } from '../data/upgrades.js';
import { fruits, productAtLevel } from '../data/products.js';
import { meats } from '../data/meats.js';
import { meatStallBuild, cashierBuilds } from '../data/builds.js';
import { customerFlow } from '../data/customerFlow.js';
import { ParkingTraffic } from './ParkingTraffic.js';
import { createWarehouseNavigation } from './Navigation.js';

export const APPLE_PRICE = 5;
const MAX_CUSTOMERS = 24;
const SHOP_SECONDS = 1.2;
const CHECKOUT_SECONDS = 1.4;

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Plain JavaScript state and movement. This module has no Phaser or DOM dependencies.
export class BusinessSimulation {
    constructor(site, layout) {
        // Starting money for new/reset saves. A loaded save restores its own balance.
        this.money = 0;
        this.sales = 0;
        this.saleEvents = [];
        this.customers = [];
        this.nextId = 0;
        this.advertisingLevel = 0;
        this.spawnTimer = customerFlow.firstArrivalSeconds;
        this.upgradeLevels = Object.fromEntries(upgrades.map(upgrade => [upgrade.id, upgrade.startLevel ?? 0]));
        this.layout = layout;
        const building = site.warehouse;
        this.world = (x, y) => ({ x: building.x + x, y: building.y + y });
        this.operations = new StoreOperations(layout, this.world);
        this.stalls = [{ id: 'apple', type: 'fruit', catalog: fruits, saleMultiplier: 1,
            upgradeLevels: this.upgradeLevels, operations: this.operations }];
        this.nextStall = 0;
        this.navigation = createWarehouseNavigation(layout, this.world);
        this.updateStaffObstacles();
        const bottom = layout.floor.y + layout.floor.height;
        const entrance = this.world(layout.entranceX, bottom + 4);
        this.entrance = entrance;
        this.insideEntrance = this.world(layout.entranceX, bottom - 10);
        // Separate streams through the mall opening instead of one shared point.
        this.arrivalEntrance = this.world(layout.entranceX + 10, bottom + 4);
        this.arrivalInside = this.world(layout.entranceX + 10, bottom - 10);
        this.departureEntrance = this.world(layout.entranceX - 10, bottom + 4);
        this.departureInside = this.world(layout.entranceX - 10, bottom - 10);
        this.doorInside = this.world(layout.entranceX + 14, 286);
        this.appleLanes = layout.appleLanes.slice(0, 1).map(point => this.createAppleLane(point, 0));
        this.checkouts = layout.checkoutStations.map(station => this.createCheckout(station));

        this.arrivals = getParkingSpots(site).map(spot => {
            const route = [...spot.route, entrance];
            return { ...spot, route, distance: route.reduce((total, point, index) =>
                total + (index ? distance(route[index - 1], point) : 0), 0) };
        }).sort((a, b) => a.distance - b.distance);
        this.traffic = new ParkingTraffic(site, this.arrivals);

        // One shopper is already parked; new traffic starts quickly and scales with advertising.
        this.spawnCustomer();
    }

    createCheckout(station) {
        return {
            stallIndex: station.stallIndex ?? 0, included: station.included ?? false,
            ...this.world(station.queue.x, station.queue.y),
            slots: station.queueSlots.map(point => this.world(point.x, point.y)),
            approach: station.approach.map(point => this.world(point.x, point.y)),
            entry: this.world(station.approach.at(-1).x, station.approach.at(-1).y),
            payment: this.world(station.payment.x, station.payment.y),
            exit: station.exit.map(point => this.world(point.x, point.y)),
            activeCustomerId: null,
            queue: []
        };
    }

    spawnCustomer(car = null) {
        if (this.customers.length >= MAX_CUSTOMERS || !this.arrivals.length) return;
        car ??= this.traffic.createCar(true);
        if (!car) return;
        const arrival = car.spot;
        const customer = {
            id: this.nextId++, arrival, carId: car.id, ...arrival.route[0],
            state: 'arriving', speed: 72 + (this.nextId % 5) * 4,
            hasApple: false, hasPaid: false, checkout: null, appleLane: 0,
            wait: 0, service: null, serviceProgress: 0,
            walking: false, walkTime: 0, headingX: 0, headingY: 1
        };
        car.customerId = customer.id;
        this.setRoute(customer, [...arrival.route.slice(1, -1), this.arrivalEntrance, this.arrivalInside,
            ...this.navigation.findPath(this.arrivalInside, this.doorInside, this.staffObstacles)]);
        this.customers.push(customer);
    }

    setRoute(customer, points) {
        setWalkingRoute(customer, points, customer.sharpCorners ? 0 : 3);
        customer.indoorTarget = null;
        customer.routeBlocked = false;
    }

    queueObstacles(customer) {
        return this.customers.filter(other => other !== customer
            && ['appleQueued', 'shopping', 'queued', 'checkingOut'].includes(other.state))
            .map(other => ({ x: other.x - 4, y: other.y - 4, width: 8, height: 8 }));
    }

    walkTo(customer, target) {
        const path = this.navigation.findPath(customer, target,
            [...this.staffObstacles, ...this.queueObstacles(customer)])
            ?? this.navigation.findPath(customer, target, this.staffObstacles);
        if (!path) {
            customer.indoorTarget = { ...target };
            customer.routeBlocked = true;
            customer.repathTimer = 0.6;
            return false;
        }
        this.setRoute(customer, path);
        customer.indoorTarget = { ...target };
        customer.repathTimer = 0.6;
        return true;
    }

    followQueue(customer, target, seconds) {
        if (!customer.indoorTarget || distance(customer.indoorTarget, target) > 0.1) {
            if (!this.walkTo(customer, target)) return false;
        }
        return this.followRoute(customer, seconds);
    }

    followRoute(customer, seconds) {
        if (customer.routeBlocked) {
            customer.repathTimer -= seconds;
            if (customer.repathTimer <= 0) this.walkTo(customer, customer.indoorTarget);
            return false;
        }
        if (customer.indoorTarget) {
            customer.repathTimer -= seconds;
            const next = customer.path[customer.pathIndex];
            if (next && customer.repathTimer <= 0) {
                customer.repathTimer = 0.6;
                if (this.navigation.blockedBy(customer, next, this.queueObstacles(customer))) {
                    this.walkTo(customer, customer.indoorTarget);
                }
            }
        }
        const previous = { x: customer.x, y: customer.y, pathIndex: customer.pathIndex,
            headingX: customer.headingX, headingY: customer.headingY };
        const arrived = followWalkingRoute(customer, seconds);
        if (!this.navigation.canStep(previous, customer)) {
            Object.assign(customer, previous, { currentSpeed: 0, walking: false });
            // A detour starting inside a wall's planning margin may have too
            // little room for a rounded corner. Follow its exact safe waypoints.
            customer.sharpCorners = true;
            if (customer.indoorTarget) this.walkTo(customer, customer.indoorTarget);
            return false;
        }
        return arrived;
    }

    separateWalkers(seconds) {
        const movingStates = ['arriving', 'toApples', 'toCheckout', 'toRegister', 'leaving'];
        const people = this.customers;
        const movable = person => !person.role && person.walking && movingStates.includes(person.state);
        // Navigation handles stationary queues and fixtures. Resolve every pair
        // of walkers here; pushing against reserved slots can deadlock a full line.
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
                const a = people[i], b = people[j];
                if (!movable(a) || !movable(b)) continue;
                const gap = distance(a, b);
                const angle = (a.id * 2.4 + b.id) % (Math.PI * 2);
                const dx = gap > 0.01 ? (a.x - b.x) / gap : Math.cos(angle);
                const dy = gap > 0.01 ? (a.y - b.y) / gap : Math.sin(angle);
                // Older shoppers have right of way. Splitting every correction
                // equally can pin the front shopper just short of their slot.
                const yielding = a.id > b.id ? a : b;
                const spacing = 18;
                if (gap >= spacing) continue;
                const push = Math.min(90 * seconds, spacing - gap);
                for (const [person, sign] of [[a, 1], [b, -1]]) {
                    if (person !== yielding) continue;
                    const next = { x: person.x + dx * push * sign, y: person.y + dy * push * sign };
                    const indoors = this.navigation.inside(person);
                    if (indoors ? this.navigation.canWalk(person, next) : this.navigation.canStep(person, next)) {
                        Object.assign(person, next);
                    }
                }
            }
        }
    }

    get employees() {
        return this.stalls.flatMap(stall => stall.operations.employees);
    }

    getBuildOffer() {
        const built = this.stalls.some(stall => stall.type === 'meat');
        return { ...meatStallBuild, index: 1, built, count: built ? 1 : 0, max: 1,
            canBuy: !built && this.money >= meatStallBuild.cost };
    }

    // The butcher's included register is a derived part of opening that shop.
    // Save the purchased count separately so version-1 saves keep every paid cashier.
    get cashiersBuilt() { return this.checkouts.filter(checkout => !checkout.included).length; }

    getCashierBuildOffer() {
        const index = this.cashiersBuilt;
        const built = index > cashierBuilds.length;
        const offer = cashierBuilds[Math.min(index - 1, cashierBuilds.length - 1)];
        return { ...offer, index, built, count: index, max: cashierBuilds.length + 1,
            canBuy: !built && this.money >= offer.cost };
    }

    buildSecondCashier() {
        return this.cashiersBuilt === 1 && this.buildCashier();
    }

    buildCashier() {
        const offer = this.getCashierBuildOffer();
        if (!offer.canBuy) return false;
        this.money -= offer.cost;
        const counter = this.layout.cashierCounters[offer.index];
        const station = this.layout.plannedCheckoutStations[offer.index];
        this.layout.cashiers.push(counter);
        this.layout.checkoutStations.push(station);
        this.checkouts.push(this.createCheckout(station));
        this.operations.addCashier(station);
        this.refreshNavigation();
        return true;
    }

    getCustomerRate(level = this.advertisingLevel) {
        return customerFlow.basePerMinute + level * customerFlow.advertisingBoost;
    }

    getAdvertisingOffer() {
        const level = this.advertisingLevel;
        const maxLevel = customerFlow.maxAdvertisingLevel;
        const cost = customerFlow.advertisingCost * 2 ** level;
        return { level, maxLevel, cost, perMinute: this.getCustomerRate(),
            nextPerMinute: this.getCustomerRate(Math.min(maxLevel, level + 1)),
            canBuy: level < maxLevel && this.money >= cost };
    }

    buyAdvertising() {
        const offer = this.getAdvertisingOffer();
        if (!offer.canBuy) return false;
        this.money -= offer.cost;
        this.advertisingLevel++;
        this.spawnTimer = Math.min(this.spawnTimer, 60 / this.getCustomerRate());
        return true;
    }

    refreshNavigation() {
        this.navigation = createWarehouseNavigation(this.layout, this.world);
        for (const stall of this.stalls) stall.operations.refreshNavigation();
        this.updateStaffObstacles();
        for (const customer of this.customers) {
            if (customer.indoorTarget) this.walkTo(customer, customer.indoorTarget);
        }
    }

    buildSecondStall() {
        return this.stalls.length === 1 && this.buildStall();
    }

    buildStall() {
        const offer = this.getBuildOffer();
        if (!offer.canBuy) return false;
        this.money -= offer.cost;
        const stallIndex = offer.index;
        const shelf = this.layout.stallShelves[stallIndex];
        this.layout.shelves.push(shelf);
        const station = this.layout.meatCheckoutStation;
        this.layout.cashiers.push(this.layout.meatCounter);
        this.layout.checkoutStations.push(station);
        this.checkouts.push(this.createCheckout(station));
        const layout = { ...this.layout, shelf, appleLanes: this.layout.stallLanes[stallIndex],
            rooms: { ...this.layout.rooms, storage: this.layout.storageRooms[stallIndex] },
            checkoutStations: [station] };
        const operations = new StoreOperations(layout, this.world, {
            employeeIdStart: 1000 + stallIndex * 100,
            stockerOffsets: [26 + stallIndex * 52, 50 + stallIndex * 52]
        });
        this.stalls.push({ id: 'meat', type: 'meat', catalog: meats, saleMultiplier: offer.saleMultiplier, operations,
            upgradeLevels: Object.fromEntries(upgrades.map(upgrade => [upgrade.id, upgrade.startLevel ?? 0])) });
        const point = layout.appleLanes[0];
        this.appleLanes.push(this.createAppleLane(point, stallIndex));
        this.refreshNavigation();
        return true;
    }

    getUpgrades(stallIndex = 0) {
        const levels = this.stalls[stallIndex].upgradeLevels;
        return upgrades.map(upgrade => {
            const level = levels[upgrade.id];
            const cost = upgradeCost(upgrade, level);
            return { ...upgrade, level, cost, canBuy: level < upgrade.maxLevel && this.money >= cost };
        });
    }

    buyUpgrade(id, stallIndex = 0) {
        if (!this.stalls[stallIndex] || (id === 'cashiers' && stallIndex !== 0)) return false;
        const upgrade = this.getUpgrades(stallIndex).find(item => item.id === id);
        if (!upgrade?.canBuy) return false;
        this.money -= upgrade.cost;
        this.stalls[stallIndex].upgradeLevels[id]++;
        if (id === 'workers') this.hireStandWorker(stallIndex);
        return true;
    }

    getProduct(stallIndex = 0, level = this.stalls[stallIndex].upgradeLevels.product) {
        const product = productAtLevel(level, this.stalls[stallIndex].catalog);
        const stallMultiplier = this.stalls[stallIndex].saleMultiplier;
        return { ...product, stallMultiplier, price: product.price * stallMultiplier };
    }

    updateStaffObstacles() {
        this.staffObstacles = this.employees.filter(person => person.role !== 'stocker')
            .map(person => ({ x: person.x - 4, y: person.y - 4, width: 8, height: 8 }));
    }

    hireStandWorker(stallIndex = 0) {
        const stall = this.stalls[stallIndex];
        const positions = this.layout.stallLanes[stallIndex];
        const position = positions[stall.operations.servers.length];
        const lane = this.createAppleLane(position, stallIndex);
        this.appleLanes.push(lane);
        stall.operations.addServer(position);
        this.updateStaffObstacles();
        // Move waiting shoppers into the new line without interrupting active service.
        const first = this.appleLanes.find(item => item.stallIndex === stallIndex);
        while (first.queue.length > lane.queue.length + 1) {
            const customer = this.customers.find(person => person.id === first.queue.at(-1));
            if (!customer || !['toApples', 'appleQueued'].includes(customer.state)) break;
            first.queue.pop();
            customer.appleLane = this.appleLanes.length - 1;
            const target = this.appleQueuePosition(lane.queue.length, customer.appleLane);
            lane.queue.push(customer.id);
            customer.state = 'toApples';
            this.walkTo(customer, target);
        }
    }

    serviceSeconds(role, level, stallIndex = 0) {
        level ??= this.stalls[stallIndex].upgradeLevels[role];
        return (role === 'servers' ? SHOP_SECONDS : CHECKOUT_SECONDS) * (1 - level * 0.15);
    }

    createAppleLane(position, stallIndex) {
        return { ...this.world(position.x, position.y), stallIndex, queue: [],
            slots: position.slots.map(point => this.world(point.x, point.y)) };
    }

    appleQueuePosition(index, laneIndex = 0) {
        return this.appleLanes[laneIndex].slots[index];
    }

    checkoutQueuePosition(checkout, index) {
        return checkout.slots[index];
    }

    joinAppleQueue(customer) {
        // Alternate stalls so both see business even when the shop is quiet.
        const stallIndex = this.nextStall++ % this.stalls.length;
        const candidates = this.appleLanes.map((lane, index) => ({ lane, index }))
            .filter(({ lane }) => lane.stallIndex === stallIndex);
        customer.appleLane = candidates.reduce((best, next) => next.lane.queue.length < best.lane.queue.length ? next : best).index;
        const lane = this.appleLanes[customer.appleLane];
        const target = this.appleQueuePosition(lane.queue.length, customer.appleLane);
        lane.queue.push(customer.id);
        customer.state = 'toApples';
        this.walkTo(customer, target);
    }

    advanceAppleQueue(customer, position, seconds) {
        return this.followQueue(customer, this.appleQueuePosition(position, customer.appleLane), seconds);
    }

    joinCheckout(customer) {
        const stallIndex = this.appleLanes[customer.appleLane].stallIndex;
        const available = this.checkouts.filter(checkout => checkout.stallIndex === stallIndex
            && checkout.queue.length < checkout.slots.length);
        if (!available.length) return false;
        const score = checkout => checkout.queue.length * this.serviceSeconds('cashiers')
            + distance(customer, checkout) / customer.speed;
        const checkout = available.reduce((best, next) => score(next) < score(best) ? next : best);
        const slot = checkout.queue.length;
        checkout.queue.push(customer.id);
        const lane = this.appleLanes[customer.appleLane];
        if (lane.queue[0] === customer.id) lane.queue.shift();
        customer.checkout = checkout;
        customer.state = 'toCheckout';
        customer.service = null;
        customer.serviceProgress = 0;
        const target = this.checkoutQueuePosition(checkout, slot);
        this.walkTo(customer, target);
        return true;
    }

    payAndLeave(customer) {
        // Only the customer at the front can pay, once, after service completes.
        const amount = customer.product?.price ?? this.getProduct().price;
        this.money += amount;
        this.sales++;
        customer.hasPaid = true;
        customer.service = null;
        customer.serviceProgress = 0;
        customer.checkout.queue.shift();
        customer.checkout.activeCustomerId = null;
        this.saleEvents.push({ customerId: customer.id, amount, x: customer.x, y: customer.y });
        customer.state = 'leaving';
        // Navigate around the till, out through this shop's doorway, and down the
        // public corridor. Never join indoor destinations with unchecked segments.
        const path = [];
        let from = customer;
        const store = this.layout.stores[customer.checkout.stallIndex];
        const shopExit = this.world(store.entrance.x, 284);
        const corridorExit = this.world(this.layout.entranceX - 12, 312);
        for (const target of [...customer.checkout.exit, shopExit, corridorExit, this.departureInside]) {
            const section = this.navigation.findPath(from, target, this.staffObstacles)
                ?? this.navigation.findPath(from, target);
            if (!section) throw new Error('Mall exit route is blocked');
            path.push(...section);
            from = target;
        }
        this.setRoute(customer, [...path, this.departureEntrance, ...customer.arrival.route.slice(0, -1).reverse()]);
    }

    drainSaleEvents() {
        return this.saleEvents.splice(0);
    }

    update(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return;
        // The clock handles elapsed time; each individual simulation step stays small.
        seconds = Math.min(seconds, 0.1);
        this.spawnTimer -= seconds;
        if (this.spawnTimer <= 0) {
            this.traffic.createCar();
            this.spawnTimer += 60 / this.getCustomerRate();
        }
        for (const car of this.traffic.update(seconds, this.customers)) this.spawnCustomer(car);
        for (const customer of this.customers) {
            customer.walking = false;
            const stallIndex = this.appleLanes[customer.appleLane]?.stallIndex ?? 0;
            const operations = this.stalls[stallIndex].operations;
            // Fixtures may have been built or restored while this shopper was outside.
            // Pick the current indoor route as soon as they cross the entrance.
            if (customer.state === 'arriving' && !customer.indoorTarget && this.navigation.inside(customer)) {
                this.walkTo(customer, this.doorInside);
            }
            if (customer.state === 'arriving' && this.followRoute(customer, seconds)) {
                this.joinAppleQueue(customer);
            } else if (customer.state === 'toApples' && this.followQueue(customer,
                this.appleQueuePosition(this.appleLanes[customer.appleLane].queue.indexOf(customer.id), customer.appleLane), seconds)) {
                customer.state = 'appleQueued';
            } else if (customer.state === 'appleQueued') {
                const position = this.appleLanes[customer.appleLane].queue.indexOf(customer.id);
                if (this.advanceAppleQueue(customer, position, seconds) && position === 0) {
                    customer.state = 'shopping';
                    customer.serviceDuration = this.serviceSeconds('servers', undefined, stallIndex);
                    customer.wait = customer.serviceDuration;
                    customer.service = operations.inventory.apples > 0 ? 'apples' : null;
                    customer.serviceProgress = 0;
                }
            } else if (customer.state === 'shopping') {
                if (!customer.hasApple && operations.inventory.apples === 0) {
                    customer.serviceDuration = this.serviceSeconds('servers', undefined, stallIndex);
                    customer.wait = customer.serviceDuration;
                    customer.service = null;
                    customer.serviceProgress = 0;
                    continue;
                }
                customer.service = 'apples';
                customer.wait -= seconds;
                customer.serviceProgress = Math.min(1, 1 - Math.max(0, customer.wait) / (customer.serviceDuration ?? SHOP_SECONDS));
                if (customer.wait <= 0) {
                    // A shopper waiting for a cashier must never take a second apple.
                    if (!customer.hasApple) {
                        if (!operations.takeApple()) continue;
                        customer.hasApple = true;
                        // Keep the collected fruit and its value even if the stand upgrades later.
                        customer.product = this.getProduct(stallIndex);
                    }
                    this.joinCheckout(customer);
                }
            } else if (customer.state === 'toCheckout' && this.followQueue(customer,
                this.checkoutQueuePosition(customer.checkout, customer.checkout.queue.indexOf(customer.id)), seconds)) {
                customer.state = 'queued';
                customer.wait = CHECKOUT_SECONDS;
            } else if (customer.state === 'queued') {
                const position = customer.checkout.queue.indexOf(customer.id);
                const target = this.checkoutQueuePosition(customer.checkout, position);
                if (this.followQueue(customer, target, seconds) && position === 0
                    && customer.checkout.activeCustomerId === null) {
                    customer.checkout.activeCustomerId = customer.id;
                    customer.state = 'toRegister';
                    this.walkTo(customer, customer.checkout.payment);
                }
            } else if (customer.state === 'toRegister' && this.followRoute(customer, seconds)) {
                customer.state = 'checkingOut';
                customer.serviceDuration = this.serviceSeconds('cashiers');
                customer.wait = customer.serviceDuration;
                customer.service = 'checkout';
                customer.serviceProgress = 0;
                customer.walking = false;
                customer.headingX = -1;
                customer.headingY = 0;
            } else if (customer.state === 'checkingOut') {
                customer.wait = Math.max(0, customer.wait - seconds);
                customer.serviceProgress = Math.min(1, 1 - customer.wait / customer.serviceDuration);
                if (customer.wait <= 0) this.payAndLeave(customer);
            } else if (customer.state === 'leaving' && this.followRoute(customer, seconds)) {
                this.traffic.depart(customer.carId);
                customer.state = 'gone';
            }
        }
        this.separateWalkers(seconds);
        this.customers = this.customers.filter(customer => customer.state !== 'gone');
        this.stalls.forEach((stall, stallIndex) => {
            const productId = this.getProduct(stallIndex).id;
            for (const worker of stall.operations.stockers) worker.productId = productId;
            const serving = this.appleLanes.filter(lane => lane.stallIndex === stallIndex).map(lane =>
                this.customers.some(customer => customer.appleLane === this.appleLanes.indexOf(lane)
                    && customer.state === 'shopping' && !customer.hasApple && stall.operations.inventory.apples > 0));
            stall.operations.update(seconds, this.checkouts.filter(checkout => checkout.stallIndex === stallIndex), serving);
        });
    }
}
