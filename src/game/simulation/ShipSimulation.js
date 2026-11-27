import { spaceship, shipDeck, shipCheckout, shipDisplay, shipStockroom, BASE_LIFT_WIDTH, MAX_SHOP_EXPANSIONS, MAX_SHOP_STALLS, shipWingLiftX, shipWingRoomOffset, TRANSFER_FLOOR, CLOTHING_CARGO_FLOOR, shipWalkway, EXTRA_DOCKS, SECOND_CARGO_FLOOR, FLEET, departmentShip } from '../data/spaceship.js';
import { productAtLevel } from '../data/products.js';
import { departments } from '../data/departments.js';
import { upgrades, upgradeCost } from '../data/upgrades.js';
import { cashierBuilds } from '../data/builds.js';
import { customerFlow } from '../data/customerFlow.js';
import { SHELF_CAPACITY, RESTOCK_BATCH } from './StoreOperations.js';

const MAX_CUSTOMERS = 12;
const QUEUE_SPACING = 28;
const levels = () => Object.fromEntries(upgrades.map(item => [item.id, item.startLevel ?? 0]));

// The ship uses horizontal walking and an actual shared lift. Economy data, save
// snapshots and UI contracts are reused; mall navigation and cars are not involved.
export class ShipSimulation {
    constructor() {
        this.isSpaceship = true;
        this.secondShipOwned = false;
        this.selectedShip = 0;
        this.departmentDefinitions = departments;
        this.liftLevels = { speed: 0, capacity: 0 };
        this.wingLiftLevels = { speed: 0, capacity: 0 };
        this.wingLift = { floor: 16, y: 1010, targetFloor: 16, passengers: [], phase: 'idle', timer: 0 };
        this.money = 0; // Starting money. Existing saves restore their own balance.
        this.sales = 0;
        this.saleEvents = [];
        this.customers = [];
        this.checkouts = [];
        this.stalls = [];
        this.nextId = 0;
        this.nextEmployeeId = 1000;
        this.nextStall = 0;
        this.advertisingLevel = 0;
        this.elapsed = 0;
        this.arrivalBudget = 3;
        this.boardingTimer = 0;
        this.shuttle = { phase: 'docked', x: 94, y: 830, timer: 6, visits: 1 };
        this.docks = [{ id: 0, shipId: 0, floor: 0, shuttle: this.shuttle }];
        this.satelliteDock = { id: 6, shipId: 1, floor: 16, arrivalBudget: 3, boardingTimer: 0,
            shuttle: { phase: 'docked', x: 94, y: 1010, timer: 6, visits: 1 } };
        this.lift = { floor: 0, y: 830, targetFloor: 0, passengers: [], phase: 'idle', timer: 0 };
        this.addDepartment('fruit');
        this.upgradeLevels = this.stalls[0].upgradeLevels;
        this.spawnCustomer();
    }

    employee(role, stallIndex, x, y) {
        return { id: this.nextEmployeeId++, role, department: this.stalls[stallIndex]?.type,
            stallIndex, shipId: departmentShip(stallIndex), x, y, homeX: x, walking: false, walkTime: 0, working: false, carriedApples: 0 };
    }

    addDepartment(type) {
        const index = this.stalls.length, definition = departments[index];
        const operations = {
            inventory: { capacity: SHELF_CAPACITY, apples: SHELF_CAPACITY, taken: 0, delivered: 0 },
            servers: [], stockers: [], cashiers: [],
        };
        this.stalls.push({ ...definition, type, expansion: 0, displaysBuilt: 1, upgradeLevels: levels(), operations });
        this.stalls[index].displayLevels = [this.stalls[index].upgradeLevels];
        operations.stockers.push({ ...this.employee('stocker', index, shipStockroom(this, departmentShip(index)).x + 850 - (index >= 5 ? index - 5 : index) * 112, shipStockroom(this, departmentShip(index)).walkY),
            floor: this.cargoFloor(index), state: 'idle', reserved: 0, speedLevel: 0, capacityLevel: 0 });
        this.addCheckout(index);
        if (index >= 5) this.secondShipOwned = true;
        this.docks.forEach(dock => {
            if (dock.id && EXTRA_DOCKS[dock.id - 1].floor === 'cargo') dock.floor = this.stockFloor;
            dock.shuttle.y = this.floorDeck(dock.floor).walkY;
        });
    }

    get employees() { return this.stalls.flatMap(stall => Object.values(stall.operations).filter(Array.isArray).flat()); }
    get cashiersBuilt() { return this.checkouts.filter(item => item.stallIndex === 0).length; }

    addCheckout(stallIndex) {
        const index = this.checkouts.filter(item => item.stallIndex === stallIndex).length;
        const rect = shipCheckout(stallIndex, index);
        const station = { ...rect, queue: [], activeCustomerId: null, included: stallIndex === 1,
            payment: { x: rect.x + 12, y: this.floorDeck(stallIndex).walkY + 4 } };
        this.checkouts.push(station);
        this.stalls[stallIndex].operations.cashiers.push(this.employee('cashier', stallIndex, rect.x + 2, rect.y + 19));
    }

    getDisplayLevels(shopIndex = 0, displayIndex = 0) {
        const shop = this.stalls[shopIndex];
        return { ...shop.upgradeLevels, ...shop.displayLevels[displayIndex],
            cashiers: shop.upgradeLevels.cashiers, workers: shop.upgradeLevels.workers };
    }
    getProduct(stallIndex = 0, level, displayIndex = 0) {
        const stall = this.stalls[stallIndex];
        level ??= this.getDisplayLevels(stallIndex, displayIndex).product;
        const product = productAtLevel(level, stall.catalog);
        return { ...product, stallMultiplier: stall.saleMultiplier, price: product.price * stall.saleMultiplier };
    }
    getUpgrades(stallIndex = 0, displayIndex = 0) {
        return upgrades.map(upgrade => {
            const level = this.getDisplayLevels(stallIndex, displayIndex)[upgrade.id], cost = upgradeCost(upgrade, level);
            return { ...upgrade, level, cost, canBuy: upgrade.id !== 'workers' && level < upgrade.maxLevel && this.money >= cost };
        });
    }
    buyUpgrade(id, stallIndex = 0, displayIndex = 0) {
        const shop = this.stalls[stallIndex];
        if (!shop?.displayLevels[displayIndex] || id === 'workers') return false;
        const offer = this.getUpgrades(stallIndex, displayIndex).find(item => item.id === id);
        if (!offer?.canBuy) return false;
        this.money -= offer.cost;
        const target = id === 'cashiers' ? shop.upgradeLevels : shop.displayLevels[displayIndex];
        target[id]++;
        return true;
    }
    // Legacy second-server purchases now provide an extra self-service pickup lane.
    hireStandWorker() { return false; }
    serviceSeconds(role, level, stallIndex = 0, displayIndex = 0) {
        level ??= this.getDisplayLevels(stallIndex, displayIndex)[role];
        return (role === 'servers' ? 1.2 : 1.4) * (1 - level * 0.15);
    }
    get wingLiftX() { return shipWingLiftX(this); }
    get wingOffset() { return shipWingRoomOffset(this); }
    get clothingOpen() { return this.stalls.length >= 7; }
    isWingFloor(floor) { return [5, 6, SECOND_CARGO_FLOOR, 16].includes(floor); }
    get wingOpen() { return this.secondShipOwned; }
    get fleet() { return FLEET.filter(ship => ship.id === 0 || this.secondShipOwned); }
    get allDocks() { return this.secondShipOwned ? [...this.docks, this.satelliteDock] : this.docks; }
    get visibleDocks() { return this.allDocks.filter(dock => dock.shipId === this.selectedShip); }
    cargoFloor(index) { return departmentShip(index) === 1 ? SECOND_CARGO_FLOOR : this.stockFloor; }
    selectShip(id) {
        if (!this.fleet.some(ship => ship.id === id)) return false;
        this.selectedShip = id; return true;
    }
    getShipOffer() {
        const locked = this.stalls.length < 5;
        return { name: 'Aurora', cost: 20000, built: this.secondShipOwned, locked,
            canBuy: !locked && !this.secondShipOwned && this.money >= 20000 };
    }
    buyShip() {
        const offer = this.getShipOffer();
        if (!offer.canBuy) return false;
        this.money -= offer.cost; this.secondShipOwned = true; return true;
    }
    get shopDeckCount() { return 5; }
    get dockFloor() { return 0; }
    get customerCapacity() { return MAX_CUSTOMERS + (this.docks.length - 1) * 6 + (this.secondShipOwned ? MAX_CUSTOMERS : 0); }
    customerDock(person) { return this.allDocks.find(dock => dock.id === (person.dockId ?? 0)) ?? this.docks[0]; }
    getDockOffer() {
        const level = this.docks.length - 1, definition = EXTRA_DOCKS[level] ?? EXTRA_DOCKS.at(-1);
        const locked = this.stalls.length < 5;
        return { level, maxLevel: EXTRA_DOCKS.length, cost: definition.cost, current: this.docks.length,
            next: Math.min(EXTRA_DOCKS.length + 1, this.docks.length + 1), locked,
            perMinute: definition.perMinute, canBuy: !locked && level < EXTRA_DOCKS.length && this.money >= definition.cost };
    }
    addDock() {
        const definition = EXTRA_DOCKS[this.docks.length - 1];
        if (!definition) return;
        const floor = definition.floor === 'cargo' ? this.stockFloor : definition.floor;
        this.docks.push({ id: this.docks.length, shipId: 0, floor, arrivalBudget: 2, boardingTimer: 0,
            shuttle: { phase: 'approaching', x: -70 - this.docks.length * 60, y: this.floorDeck(floor).walkY, timer: 6, visits: 0 } });
    }
    buyDock() {
        const offer = this.getDockOffer();
        if (!offer.canBuy) return false;
        this.money -= offer.cost; this.addDock(); return true;
    }
    get stockFloor() { return CLOTHING_CARGO_FLOOR; }
    floorDeck(index) {
        if (index === this.stockFloor || index === SECOND_CARGO_FLOOR) return shipStockroom(this, index === SECOND_CARGO_FLOOR ? 1 : 0);
        if (index === TRANSFER_FLOOR || index === 16) return shipWalkway(this);
        const dockY = { 10: 830, 11: 650, 12: 470, 13: 290 }[index];
        return dockY ? { id: 'arrival', x: 188, width: 992, walkY: dockY, side: 'left' } : shipDeck(index);
    }
    landingX(floor) {
        const deck = this.floorDeck(floor);
        return deck.side === 'left' ? 1196 : 1330;
    }
    getBuildOffer() {
        const built = this.stalls.length >= departments.length;
        const definition = departments[Math.min(this.stalls.length, departments.length - 1)];
        const product = productAtLevel(1, definition.catalog);
        return { ...definition, location: `${definition.name} / Deck ${spaceship.decks[Math.min(this.stalls.length, departments.length - 1)].number}`,
            product: { ...product, price: product.price * definition.saleMultiplier }, built, count: built ? 1 : 0, max: 1,
            locked: this.stalls.length >= 5 && !this.secondShipOwned,
            canBuy: !built && (this.stalls.length < 5 || this.secondShipOwned) && this.money >= definition.cost };
    }
    buildStall() {
        const offer = this.getBuildOffer();
        if (!offer.canBuy) return false;
        this.money -= offer.cost;
        this.addDepartment(offer.type);
        return true;
    }
    getCashierBuildOffer(stallIndex = 0) {
        const count = this.checkouts.filter(item => item.stallIndex === stallIndex).length;
        const offer = cashierBuilds[Math.min(count - 1, cashierBuilds.length - 1)];
        return { ...offer, count, max: 4, built: count >= 4, canBuy: count < 4 && this.money >= offer.cost };
    }
    buildCashier(stallIndex = 0) {
        if (!this.stalls[stallIndex]) return false;
        const offer = this.getCashierBuildOffer(stallIndex);
        if (!offer.canBuy) return false;
        this.money -= offer.cost;
        this.addCheckout(stallIndex);
        return true;
    }
    getDisplayOffer(index) {
        const shop = this.stalls[index], max = shop.expansion + 1, cost = 100 * (index + 1) * shop.displaysBuilt;
        return { cost, count: shop.displaysBuilt, max, built: shop.displaysBuilt >= MAX_SHOP_STALLS,
            locked: shop.displaysBuilt >= max, canBuy: shop.displaysBuilt < MAX_SHOP_STALLS && shop.displaysBuilt < max && this.money >= cost };
    }
    buildDisplay(index) {
        const offer = this.getDisplayOffer(index);
        if (!offer.canBuy) return false;
        this.money -= offer.cost;
        const shop = this.stalls[index]; shop.displaysBuilt++;
        shop.displayLevels.push(levels());
        shop.operations.inventory.capacity += SHELF_CAPACITY;
        // Added fixtures start empty: the cargo crew visibly fills them.
        return true;
    }
    getExpansionOffer(index) {
        const level = this.stalls[index].expansion, cost = 300 * 4 ** level;
        return { level, maxLevel: MAX_SHOP_EXPANSIONS, cost, canBuy: level < MAX_SHOP_EXPANSIONS && this.money >= cost };
    }
    expandShop(index) {
        const offer = this.getExpansionOffer(index);
        if (!offer.canBuy) return false;
        this.money -= offer.cost; this.stalls[index].expansion++;
        return true;
    }
    get liftCapacity() { return 1 + this.liftLevels.capacity; }
    get liftSpeed() { return 120 + 60 * this.liftLevels.speed; }
    get liftWidth() { return BASE_LIFT_WIDTH + this.liftLevels.capacity * 20; }
    get liftLandingX() { return this.landingX(0); }

    getLiftOffer(id, liftId = 'main') {
        const wing = liftId === 'wing', levels = wing ? this.wingLiftLevels : this.liftLevels;
        const level = levels[id], cost = (id === 'speed' ? 100 : 150) * 2 ** level;
        return { level, maxLevel: 3, cost, current: id === 'speed' ? 120 + 60 * levels.speed : 1 + levels.capacity,
            next: id === 'speed' ? 120 + 60 * Math.min(3, level + 1) : 1 + Math.min(3, level + 1),
            canBuy: level < 3 && this.money >= cost };
    }
    buyLiftUpgrade(id, liftId = 'main') {
        if (!['speed', 'capacity'].includes(id) || (liftId === 'wing' && !this.wingOpen)) return false;
        const offer = this.getLiftOffer(id, liftId);
        if (!offer.canBuy) return false;
        this.money -= offer.cost;
        (liftId === 'wing' ? this.wingLiftLevels : this.liftLevels)[id]++;
        return true;
    }
    getStockerOffer(index, id) {
        const worker = this.stalls[index].operations.stockers[0], level = worker[id + 'Level'];
        const cost = 60 * (level + 1);
        return { level, maxLevel: 4, cost, current: id === 'speed' ? 62 + 16 * level : RESTOCK_BATCH + 3 * level,
            next: id === 'speed' ? 62 + 16 * Math.min(4, level + 1) : RESTOCK_BATCH + 3 * Math.min(4, level + 1),
            canBuy: level < 4 && this.money >= cost };
    }
    buyStockerUpgrade(index, id) {
        if (!['speed', 'capacity'].includes(id) || !this.stalls[index]) return false;
        const offer = this.getStockerOffer(index, id);
        if (!offer.canBuy) return false;
        this.money -= offer.cost; this.stalls[index].operations.stockers[0][id + 'Level']++;
        return true;
    }
    get agents() { return [...this.customers, ...this.stalls.flatMap(shop => shop.operations.stockers)]; }
    get pickupPositions() {
        return this.stalls.map((shop, index) => Array.from({ length: shop.displaysBuilt + shop.upgradeLevels.workers }, (_, lane) => {
            const display = shipDisplay(index, Math.min(lane, shop.displaysBuilt - 1));
            return display.x + (lane >= shop.displaysBuilt ? 94 : 34);
        }));
    }
    getCustomerRate(level = this.advertisingLevel) { return customerFlow.basePerMinute + level * customerFlow.advertisingBoost; }
    getAdvertisingOffer() {
        const level = this.advertisingLevel, maxLevel = customerFlow.maxAdvertisingLevel;
        const cost = customerFlow.advertisingCost * 2 ** level;
        const dockTraffic = this.docks.slice(1).reduce((sum, dock) => sum + EXTRA_DOCKS[dock.id - 1].perMinute, 0);
        return { level, maxLevel, cost, perMinute: this.getCustomerRate() * (this.secondShipOwned ? 2 : 1) + dockTraffic,
            nextPerMinute: this.getCustomerRate(Math.min(maxLevel, level + 1)) * (this.secondShipOwned ? 2 : 1) + dockTraffic, canBuy: level < maxLevel && this.money >= cost };
    }
    buyAdvertising() {
        const offer = this.getAdvertisingOffer();
        if (!offer.canBuy) return false;
        this.money -= offer.cost;
        this.advertisingLevel++;
        return true;
    }

    move(person, x, seconds, speed = 96) {
        const delta = x - person.x, step = Math.min(Math.abs(delta), speed * seconds);
        person.x += Math.sign(delta) * step;
        person.walking = step > 0;
        person.facing = Math.sign(delta) || person.facing || 1;
        if (step) person.walkTime += seconds;
        const arrived = Math.abs(person.x - x) < 0.01;
        if (arrived) person.x = x;
        return arrived;
    }
    spawnCustomer(dock = this.docks[0]) {
        const localCapacity = dock.shipId === 1 ? MAX_CUSTOMERS : MAX_CUSTOMERS + (this.docks.length - 1) * 6;
        if (this.customers.filter(person => person.shipId === dock.shipId).length >= localCapacity) return false;
        if (this.customers.length >= this.customerCapacity || dock.shuttle.phase !== 'docked') return false;
        const shops = this.stalls.map((shop, index) => index).filter(index => departmentShip(index) === dock.shipId);
        if (!shops.length) return false;
        this.customers.push({ id: this.nextId++, shipId: dock.shipId, dockId: dock.id, x: spaceship.dockX, y: dock.shuttle.y, floor: dock.floor, stallIndex: shops[(dock.nextShop = (dock.nextShop ?? -1) + 1) % shops.length],
            state: 'arriving', hasApple: false, hasPaid: false, walking: false, walkTime: 0, serviceProgress: 0, lane: 0 });
        const budget = dock.id === 0 ? this : dock;
        budget.arrivalBudget = Math.max(0, budget.arrivalBudget - 1);
        return true;
    }
    requestLift(person, targetFloor, purpose) {
        person.liftId = departmentShip(person.stallIndex) === 1 ? 'wing' : 'main';
        person.liftTarget = targetFloor; person.liftPurpose = purpose;
        if (Math.abs(person.x - this.landingX(person.floor)) < 16) this.queueLift(person, person.liftId, targetFloor, purpose);
        else person.state = 'approachingLift';
    }
    queueLift(customer, liftId, targetFloor, purpose) {
        customer.liftId = liftId;
        customer.state = 'waitingLift';
        customer.liftTarget = targetFloor;
        customer.liftPurpose = purpose;
        customer.waitSince = this.elapsed;
    }
    liftQueuePosition(person, index = 0) {
        const direction = this.floorDeck(person.floor).side === 'left' ? -1 : 1;
        return this.landingX(person.floor) + direction * (12 + index * QUEUE_SPACING);
    }
    updateLift(seconds, lift = this.lift, liftId = 'main') {
        const levels = liftId === 'wing' ? this.wingLiftLevels : this.liftLevels;
        const liftX = liftId === 'wing' ? this.wingLiftX : spaceship.liftX;
        const speed = 120 + 60 * levels.speed, capacity = 1 + levels.capacity;
        if (lift.phase === 'moving') {
            const targetY = this.floorDeck(lift.targetFloor).walkY;
            lift.y += Math.sign(targetY - lift.y) * Math.min(Math.abs(targetY - lift.y), speed * seconds);
            lift.passengers.forEach(person => { person.y = lift.y; });
            if (Math.abs(lift.y - targetY) < 0.01) {
                lift.y = targetY; lift.floor = lift.targetFloor; lift.phase = 'opening'; lift.timer = 0.25;
            }
        } else if (lift.phase === 'opening') {
            lift.timer -= seconds;
            if (lift.timer <= 0) {
                for (const person of lift.passengers) {
                    person.floor = lift.floor;
                    person.state = person.liftPurpose === 'connection' ? 'connectingLift' : person.liftPurpose === 'shop' ? 'toShop' : person.liftPurpose === 'leave' ? 'leaving'
                        : person.liftPurpose === 'deliver' ? 'delivering' : 'returning';
                }
                lift.passengers = []; lift.phase = 'idle';
            }
        } else if (lift.phase === 'boarding') {
            let boarded = true;
            lift.passengers.forEach((person, i) => {
                if (!this.move(person, liftX + i * 20, seconds, person.role ? this.getStockerOffer(person.stallIndex, 'speed').current : 96)) boarded = false;
            });
            if (boarded) {
                lift.passengers.forEach(person => { person.state = 'inLift'; });
                lift.targetFloor = lift.passengers[0].liftTarget; lift.phase = 'moving';
            }
        } else {
            const waiting = this.agents.filter(person => person.state === 'waitingLift' && (person.liftId ?? 'main') === liftId).sort((a, b) => a.waitSince - b.waitSince);
            const first = waiting[0];
            if (!first) return;
            if (first.floor !== lift.floor) { lift.targetFloor = first.floor; lift.phase = 'moving'; }
            else if (Math.abs(first.x - this.liftQueuePosition(first)) < 1) {
                // FIFO destination batching: stockers and customers share the same queue.
                lift.passengers = waiting.filter(person => person.floor === first.floor && person.liftTarget === first.liftTarget)
                    .slice(0, capacity);
                lift.passengers.forEach(person => { person.state = 'boardingLift'; });
                lift.phase = 'boarding';
            }
        }
    }
    waitForLift(person, seconds, speed = 96) {
        const queue = this.agents.filter(agent => agent.state === 'waitingLift' && this.floorDeck(agent.floor).walkY === this.floorDeck(person.floor).walkY && (agent.liftId ?? 'main') === (person.liftId ?? 'main'))
            .sort((a, b) => a.waitSince - b.waitSince);
        this.move(person, this.liftQueuePosition(person, queue.indexOf(person)), seconds, speed);
    }
    updateShuttle(seconds, dock = this.docks[0]) {
        const ship = dock.shuttle, budget = dock.id === 0 ? this : dock;
        const rate = dock.id === 0 || dock.shipId === 1 ? this.getCustomerRate() : EXTRA_DOCKS[dock.id - 1].perMinute;
        budget.arrivalBudget = Math.min(6, budget.arrivalBudget + rate / 60 * seconds);
        budget.boardingTimer -= seconds;
        const visitors = this.customers.filter(person => (person.dockId ?? 0) === dock.id);
        if (ship.phase === 'approaching') {
            ship.x = Math.min(spaceship.dockX, ship.x + seconds * 90);
            if (ship.x === spaceship.dockX) { ship.phase = 'docked'; ship.timer = 6; ship.visits++; }
        } else if (ship.phase === 'departing') {
            ship.x -= seconds * 90;
            if (ship.x < -90) ship.phase = 'approaching';
        } else {
            ship.timer -= seconds;
            const departures = visitors.some(person => person.state === 'waitingDeparture' && person.x <= spaceship.airlockX + 13);
            // Keep the shuttle doorway clear without pausing arrivals for people
            // who are still walking back from a shop.
            const doorwayBusy = visitors.some(person => person.state === 'boardingShip' && person.x < spaceship.dockX + QUEUE_SPACING);
            if (!doorwayBusy && budget.arrivalBudget >= 1 && budget.boardingTimer <= 0 && this.spawnCustomer(dock)) budget.boardingTimer = 1.1;
            const onBridge = this.customers.some(person => (person.dockId ?? 0) === dock.id && (person.state === 'boardingShip'
                || (person.state === 'arriving' && person.x < spaceship.airlockX + 12)));
            if (ship.timer <= 0 && !onBridge && !departures) ship.phase = 'departing';
        }
    }
    joinProductLine(customer) {
        const lines = this.pickupPositions[customer.stallIndex].map((_, index) => this.customers.filter(person => person.stallIndex === customer.stallIndex
            && person.lane === index && ['toProduct', 'shopping'].includes(person.state)));
        const lane = lines.reduce((best, line, index) => line.length < lines[best].length ? index : best, 0);
        if (lines[lane].length >= 4) return false;
        customer.lane = lane;
        customer.displayIndex = Math.min(lane, this.stalls[customer.stallIndex].displaysBuilt - 1);
        customer.productQueueSince = this.elapsed;
        customer.state = 'toProduct';
        return true;
    }
    joinCheckout(customer) {
        const options = this.checkouts.filter(item => item.stallIndex === customer.stallIndex && item.queue.length < 2);
        if (!options.length) return false;
        const checkout = options.reduce((best, item) => item.queue.length < best.queue.length ? item : best);
        checkout.queue.push(customer.id);
        customer.checkout = checkout;
        customer.state = 'toCheckout';
        customer.service = null;
        return true;
    }
    updateCustomer(customer, seconds) {
        const operations = this.stalls[customer.stallIndex].operations;
        const dock = this.customerDock(customer);
        customer.walking = false;
        if (customer.state === 'arriving') {
            if (this.move(customer, spaceship.airlockX + 20, seconds)) {
                if (customer.stallIndex !== dock.floor) this.requestLift(customer, customer.stallIndex, 'shop');
                else customer.state = 'toShop';
            }
        } else if (customer.state === 'approachingLift') {
            if (this.move(customer, this.landingX(customer.floor), seconds)) this.queueLift(customer, customer.liftId, customer.liftTarget, customer.liftPurpose);
        } else if (customer.state === 'waitingLift') {
            this.waitForLift(customer, seconds);
        } else if (customer.state === 'toShop') {
            // Enter the shop before choosing a display. If every line is full,
            // use spaced waiting spots beyond the displays instead of the doorway.
            const deck = this.floorDeck(customer.floor);
            customer.shopEntryX ??= customer.x < deck.x || deck.side === 'right' ? deck.x + 4 : deck.x + deck.width - 4;
            if (!customer.enteredShop) customer.enteredShop = this.move(customer, customer.shopEntryX, seconds);
            if (customer.enteredShop && !this.joinProductLine(customer)) {
                const waiting = this.customers.filter(person => person.stallIndex === customer.stallIndex && person.state === 'toShop');
                const display = shipDisplay(customer.stallIndex, this.stalls[customer.stallIndex].displaysBuilt - 1);
                this.move(customer, display.x + display.width + 16 + waiting.indexOf(customer) * QUEUE_SPACING, seconds);
            }
        } else if (customer.state === 'toProduct') {
            customer.displayIndex = Math.min(customer.lane, this.stalls[customer.stallIndex].displaysBuilt - 1);
            const queue = this.customers.filter(person => person.stallIndex === customer.stallIndex && person.lane === customer.lane
                && ['toProduct', 'shopping'].includes(person.state))
                .sort((a, b) => (a.productQueueSince ?? 0) - (b.productQueueSince ?? 0) || a.id - b.id);
            const index = queue.indexOf(customer), target = this.pickupPositions[customer.stallIndex][customer.lane] - index * QUEUE_SPACING;
            if (this.move(customer, target, seconds) && index === 0) {
                customer.state = 'shopping'; customer.wait = this.serviceSeconds('servers', undefined, customer.stallIndex, customer.displayIndex);
                customer.serviceDuration = customer.wait;
            }
        } else if (customer.state === 'shopping') {
            if (!customer.hasApple && operations.inventory.apples > 0) {
                customer.service = 'apples';
                customer.wait = Math.max(0, customer.wait - seconds);
                customer.serviceProgress = 1 - customer.wait / customer.serviceDuration;
                if (customer.wait === 0) {
                    operations.inventory.apples--; operations.inventory.taken++;
                    customer.product = this.getProduct(customer.stallIndex, undefined, customer.displayIndex); customer.hasApple = true;
                }
            }
            if (customer.hasApple) this.joinCheckout(customer);
        } else if (customer.state === 'toCheckout') {
            const checkout = customer.checkout, index = checkout.queue.indexOf(customer.id);
            const target = checkout.payment.x + index * QUEUE_SPACING;
            if (this.move(customer, target, seconds) && index === 0 && checkout.activeCustomerId === null) {
                customer.state = 'checkingOut'; checkout.activeCustomerId = customer.id;
                customer.wait = this.serviceSeconds('cashiers', undefined, customer.stallIndex); customer.serviceDuration = customer.wait; customer.service = 'checkout';
            }
        } else if (customer.state === 'checkingOut') {
            customer.wait = Math.max(0, customer.wait - seconds);
            customer.serviceProgress = 1 - customer.wait / customer.serviceDuration;
            if (customer.wait === 0) {
                this.money += customer.product.price; this.sales++; customer.hasPaid = true; customer.service = null;
                this.saleEvents.push({ shipId: customer.shipId, customerId: customer.id, amount: customer.product.price, x: customer.x, y: customer.y });
                customer.checkout.queue.shift(); customer.checkout.activeCustomerId = null; customer.state = 'leaving';
            }
        } else if (customer.state === 'leaving') {
            if (customer.floor !== dock.floor) {
                if (this.move(customer, this.landingX(customer.floor), seconds)) this.requestLift(customer, dock.floor, 'leave');
            } else {
                customer.state = 'waitingDeparture'; customer.departureSince = this.elapsed;
            }
        } else if (customer.state === 'waitingDeparture') {
            const queue = this.customers.filter(person => person.state === 'waitingDeparture' && (person.dockId ?? 0) === dock.id)
                .sort((a, b) => a.departureSince - b.departureSince || a.id - b.id);
            const boarding = this.customers.some(person => person.state === 'boardingShip' && (person.dockId ?? 0) === dock.id && person.x > spaceship.airlockX + 12 - QUEUE_SPACING);
            const index = queue.indexOf(customer), target = spaceship.airlockX + 12 + (index + Number(boarding)) * QUEUE_SPACING;
            const ready = this.move(customer, target, seconds);
            if (ready && index === 0 && !boarding && dock.shuttle.phase === 'docked') customer.state = 'boardingShip';
        } else if (customer.state === 'boardingShip') {
            if (this.move(customer, spaceship.dockX, seconds)) customer.state = 'gone';
        }
        if (!['inLift', 'boardingLift'].includes(customer.state)) customer.y = this.floorDeck(customer.floor).walkY;
    }
    updateWorkers(seconds) {
        this.stalls.forEach((stall, index) => {
            const { inventory, cashiers, stockers } = stall.operations;
            const worker = stockers[0];
            cashiers.forEach((person, register) => { person.working = this.checkouts.filter(item => item.stallIndex === index)[register].activeCustomerId !== null; });
            const speed = this.getStockerOffer(index, 'speed').current;
            worker.walking = false; worker.working = false;
            if (worker.state === 'idle' && inventory.apples < inventory.capacity) {
                worker.reserved = Math.min(this.getStockerOffer(index, 'capacity').current, inventory.capacity - inventory.apples);
                worker.state = 'loading'; worker.wait = 0.7;
            } else if (worker.state === 'loading') {
                worker.wait -= seconds; worker.working = true;
                if (worker.wait <= 0) { worker.carriedApples = worker.reserved; worker.state = 'toLiftDelivery'; }
            } else if (worker.state === 'toLiftDelivery' && this.move(worker, this.landingX(worker.floor), seconds, speed)) {
                this.requestLift(worker, index, 'deliver');
            } else if (worker.state === 'approachingLift') {
                if (this.move(worker, this.landingX(worker.floor), seconds, speed)) this.queueLift(worker, worker.liftId, worker.liftTarget, worker.liftPurpose);
            } else if (worker.state === 'waitingLift') this.waitForLift(worker, seconds, speed);
            else if (worker.state === 'delivering' && this.move(worker, shipDisplay(index, stall.displaysBuilt - 1).x + 120, seconds, speed)) {
                worker.state = 'restocking'; worker.wait = 0.8;
            } else if (worker.state === 'restocking') {
                worker.wait -= seconds; worker.working = true;
                if (worker.wait <= 0) {
                    const amount = Math.min(worker.carriedApples, inventory.capacity - inventory.apples);
                    inventory.apples += amount; inventory.delivered += amount;
                    worker.carriedApples = 0; worker.reserved = 0; worker.state = 'toLiftReturn';
                }
            } else if (worker.state === 'toLiftReturn' && this.move(worker, this.landingX(worker.floor), seconds, speed)) {
                this.requestLift(worker, this.cargoFloor(index), 'supply');
            } else if (worker.state === 'returning' && this.move(worker, worker.homeX, seconds, speed)) worker.state = 'idle';
            if (!['inLift', 'boardingLift'].includes(worker.state)) worker.y = this.floorDeck(worker.floor).walkY;
        });
    }

    captureShipProgress() {
        return { ...(this.secondShipOwned ? { secondShip: true } : {}), ...(this.selectedShip ? { selectedShip: this.selectedShip } : {}), lift: { ...this.liftLevels }, ...(this.docks.length > 1 ? { docks: this.docks.length - 1 } : {}), ...(this.wingOpen ? { wingLift: { ...this.wingLiftLevels } } : {}), shops: this.stalls.map((shop, index) => ({
            expansion: shop.expansion, displays: shop.displaysBuilt,
            displayLevels: shop.displayLevels.map(level => ({ product: level.product, servers: level.servers })),
            cashiers: this.checkouts.filter(counter => counter.stallIndex === index).length,
            stocker: { speed: shop.operations.stockers[0].speedLevel, capacity: shop.operations.stockers[0].capacityLevel }
        })) };
    }
    restoreShipProgress(save) {
        const progress = save.ship;
        // Ownership is explicit in the department list, including older saves.
        while (this.stalls.length < save.stalls.length) {
            const definition = departments[this.stalls.length];
            this.addDepartment(definition.type);
        }
        this.secondShipOwned = this.stalls.length >= 6 || progress?.secondShip === true;
        this.selectedShip = this.secondShipOwned && progress?.selectedShip === 1 ? 1 : 0;
        this.wingLiftLevels = { speed: progress?.wingLift?.speed ?? 0, capacity: progress?.wingLift?.capacity ?? 0 };
        this.liftLevels = { speed: progress?.lift.speed ?? 0, capacity: progress?.lift.capacity ?? 0 };
        this.stalls.forEach((shop, index) => {
            const saved = save.stalls[index], extra = progress?.shops[index];
            if (saved) Object.assign(shop.upgradeLevels, saved.levels);
            if (!progress) shop.upgradeLevels.cashiers = save.checkoutLevel;
            shop.expansion = extra?.expansion ?? 0; shop.displaysBuilt = extra?.displays ?? 1;
            // Old shared-level saves keep their purchased stalls' progress. New
            // purchases always use fresh levels; only migration copies old levels.
            shop.displayLevels = Array.from({ length: shop.displaysBuilt }, (_, i) => {
                const savedLevels = extra?.displayLevels?.[i] ?? shop.upgradeLevels;
                const target = i === 0 ? shop.upgradeLevels : levels();
                target.product = savedLevels.product; target.servers = savedLevels.servers;
                return target;
            });
            const stock = saved?.stock ?? SHELF_CAPACITY;
            const capacity = SHELF_CAPACITY * shop.displaysBuilt;
            Object.assign(shop.operations.inventory, { capacity, apples: Math.min(stock, capacity), taken: capacity - Math.min(stock, capacity), delivered: 0 });
            Object.assign(shop.operations.stockers[0], { speedLevel: extra?.stocker.speed ?? 0, capacityLevel: extra?.stocker.capacity ?? 0 });
        });
        this.stalls.forEach((shop, index) => {
            const extra = progress?.shops[index];
            while (shop.operations.cashiers.length < (extra?.cashiers ?? (index === 0 ? save.cashiers : 1))) this.addCheckout(index);
        });
        while (this.docks.length - 1 < (progress?.docks ?? 0)) this.addDock();
    }
    drainSaleEvents() { return this.saleEvents.splice(0); }
    update(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return;
        seconds = Math.min(seconds, 0.1); this.elapsed += seconds;
        this.allDocks.forEach(dock => this.updateShuttle(seconds, dock));
        this.updateLift(seconds);
        if (this.wingOpen) this.updateLift(seconds, this.wingLift, 'wing');
        for (const customer of this.customers) this.updateCustomer(customer, seconds);
        this.customers = this.customers.filter(person => person.state !== 'gone');
        this.updateWorkers(seconds);
    }
}
