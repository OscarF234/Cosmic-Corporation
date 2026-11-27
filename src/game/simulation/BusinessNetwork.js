import { networkLocations, transportTechnologies, cargoProfiles, NETWORK_RULES as rules, distanceKm, CURVATURE_PROPULSION } from '../data/businessNetwork.js';
import { cheapestPath } from './networkGraph.js';

const finite = (v, fallback = 0) => Number.isFinite(v) ? Math.max(0, v) : fallback;
const copy = value => JSON.parse(JSON.stringify(value));

// One-second deterministic stock/flow simulation. A delivery is an aggregated
// accounting batch, not a physical vehicle. Map animations never call this code.
export class BusinessNetwork {
    constructor(wallet, production = () => []) {
        this.wallet = wallet; this.production = production;
        this.nodes = networkLocations.map(node => ({ ...node }));
        this.owned = new Set(['canada-hq']); this.routes = [];
        this.stock = new Map(); this.deliveries = new Map(); this.demand = new Map();
        this.elapsed = 0; this.fraction = 0; this.nextRouteId = 1;
        this.policy = { exports: true, freightBudget: rules.startingFreightBudget, priority: 'balanced', reserve: 0 };
        this.stats = { produced: 0, delivered: 0, grossRevenue: 0, freightExpense: 0, netRevenue: 0 };
        this.recent = []; this.nodeRevenue = {}; this.expenseWindow = 0; this.expenseCommitted = 0;
        this.lastDeliveries = []; this.revision = 0;
        this.routes.push({ id: 'home-market', from: 'canada-hq', to: 'montreal', technology: 'road', quality: 1,
            refrigerated: true, distance: distanceKm(this.node('canada-hq'), this.node('montreal')), capacity: 1,
            invested: 0, paused: false, builtin: true, lastUsed: 0 });
    }
    node(id) { return this.nodes.find(node => node.id === id); }
    profile(department) { return cargoProfiles[department] ?? { mass: 1, refrigerated: false, handling: 1 }; }
    active(node) { return node && (node.kind === 'market' || this.owned.has(node.id)); }
    connected(id) {
        return id === 'canada-hq' || !!cheapestPath('canada-hq', id, this.routes.map(r => ({ ...r, paused: false })), () => 1);
    }
    buyHub(id) {
        const node = this.node(id);
        if (!node || node.kind !== 'hub' || this.owned.has(id) || this.wallet.money < node.cost) return false;
        this.wallet.money -= node.cost; this.owned.add(id); this.revision++; return true;
    }
    quote(fromId, toId, options = {}, cargo = { department: 'fruit', value: 5 }, quantity = 10) {
        const from = this.node(fromId), to = this.node(toId), technology = options.technology ?? 'road';
        const tech = transportTechnologies[technology], quality = Math.max(1, Math.min(3, Math.floor(options.quality ?? 1)));
        const refrigerated = options.refrigerated === true;
        const fail = reason => ({ valid: false, reason });
        if (!Number.isFinite(quality) || !Number.isFinite(quantity) || quantity <= 0) return fail('Choose a valid vehicle tier and shipment size.');
        if (!from || !to || from === to || !Object.hasOwn(transportTechnologies, technology)) return fail('Choose two different locations and a transport technology.');
        if (from.system !== to.system) return fail(`Interstellar trade requires ${CURVATURE_PROPULSION}.`);
        if (from.planet !== to.planet) return fail('Interplanetary freight is a future technology.');
        if (!this.active(from) || !this.active(to)) return fail('Construct the distribution hub before connecting it.');
        if (!this.connected(fromId)) return fail('Start from a location connected to Canada HQ.');
        if (this.routes.some(r => [r.from,r.to].includes(fromId) && [r.from,r.to].includes(toId))) return fail('Infrastructure already connects these locations. Select that route to upgrade it.');
        const distance = distanceKm(from, to);
        if (technology === 'road' && (from.continent !== to.continent || distance > tech.maxDistance)) return fail('Road freight needs a land connection. Use Halifax sea freight or air cargo across oceans.');
        if (tech.portRequired && (!from.port || !to.port)) return fail('Sea freight requires ports at both ends. Halifax is Canada’s Atlantic hub.');
        const route = { from: fromId, to: toId, technology, quality, refrigerated, distance, capacity: tech.capacity * quality };
        const cost = Math.ceil((tech.baseCost + distance * tech.costPerKm) * (1 + (quality - 1) * .55) + (refrigerated ? 65 : 0));
        const unitExpense = this.shippingExpense(route, cargo.department);
        const unitValue = finite(cargo.value, 5) * (to.prices ?? 1);
        return { valid: true, route, cost, distance, capacity: route.capacity, seconds: this.travelSeconds(route),
            unitExpense, shipmentExpense: unitExpense * quantity, quantity, unitValue,
            cargoAllowed: !this.profile(cargo.department).refrigerated || refrigerated,
            affordable: this.wallet.money >= cost };
    }
    buildRoute(from, to, options) {
        const quote = this.quote(from, to, options);
        if (!quote.valid || !quote.affordable) return false;
        this.wallet.money -= quote.cost;
        this.routes.push({ ...quote.route, id: `route-${this.nextRouteId++}`, invested: quote.cost, paused: false, lastUsed: 0 });
        this.revision++; return true;
    }
    routeUpgrade(id) {
        const route = this.routes.find(r => r.id === id);
        if (!route) return null;
        const cost = Math.ceil(80 * route.quality + route.distance * .02);
        return { cost, canBuy: route.quality < 3 && this.wallet.money >= cost, maxed: route.quality >= 3,
            nextCapacity: route.capacity * (route.quality + 1) / route.quality };
    }
    upgradeRoute(id) {
        const route = this.routes.find(r => r.id === id), offer = this.routeUpgrade(id);
        if (!offer?.canBuy) return false;
        this.wallet.money -= offer.cost; route.capacity = offer.nextCapacity; route.quality++; route.invested += offer.cost;
        this.revision++; return true;
    }
    toggleRoute(id) { const route = this.routes.find(r => r.id === id); if (!route) return false; route.paused = !route.paused; this.revision++; return true; }
    removeRoute(id) {
        const route = this.routes.find(r => r.id === id);
        if (!route || route.builtin) return false;
        this.wallet.money += route.invested * rules.recoveryFraction;
        this.routes = this.routes.filter(r => r !== route); this.revision++; return true;
    }
    setPolicy(changes) {
        if (typeof changes.exports === 'boolean') this.policy.exports = changes.exports;
        if (Number.isFinite(changes.freightBudget)) this.policy.freightBudget = Math.min(1e12, Math.max(0, changes.freightBudget));
        if (changes.priority === 'balanced' || Object.hasOwn(cargoProfiles, changes.priority)) this.policy.priority = changes.priority;
        if (Number.isFinite(changes.reserve)) this.policy.reserve = Math.max(0, Math.min(.8, changes.reserve));
        this.revision++;
    }
    shippingExpense(route, department) {
        const profile = this.profile(department), tech = transportTechnologies[route.technology];
        return route.distance * tech.unitKmCost * profile.mass * profile.handling
            * (profile.refrigerated ? 1.45 : 1) / (1 + .18 * (route.quality - 1));
    }
    travelSeconds(route) { return Math.max(3, route.distance / (transportTechnologies[route.technology].kmPerSecond * (1 + .25 * (route.quality - 1)))); }
    addStock(line, quantity) {
        const id = `${line.factoryId}|${line.productId}`, existing = this.stock.get(id);
        if (existing) {
            existing.value = (existing.value * existing.quantity + line.value * quantity) / Math.max(.00001, existing.quantity + quantity);
            existing.quantity += quantity;
        } else this.stock.set(id, { factoryId: line.factoryId, productId: line.productId, department: line.department, value: line.value, quantity });
    }
    inventory(factoryId = 'canada-hq') { return [...this.stock.values()].filter(s => s.factoryId === factoryId); }
    path(from, to, department, remaining) {
        const profile = this.profile(department);
        return cheapestPath(from, to, this.routes, r => this.shippingExpense(r, department),
            r => (!profile.refrigerated || r.refrigerated) && (!remaining || remaining.get(r.id) > .00001));
    }
    advance(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return;
        this.fraction += seconds;
        while (this.fraction + 1e-9 >= rules.tickSeconds) { this.tick(); this.fraction -= rules.tickSeconds; }
        this.fraction = Math.max(0, this.fraction);
    }
    tick() {
        this.elapsed++;
        const activity = { revenue: 0, expense: 0, produced: 0, delivered: 0 };
        if (Math.floor(this.elapsed / 60) !== this.expenseWindow) { this.expenseWindow = Math.floor(this.elapsed / 60); this.expenseCommitted = 0; }
        for (const [id, batch] of this.deliveries) if (batch.arrivesAt <= this.elapsed) {
            const gross = batch.quantity * batch.unitValue, expense = batch.quantity * batch.unitExpense, net = gross - expense;
            this.wallet.money += net; this.wallet.sales += batch.quantity;
            activity.revenue += net; activity.expense += expense; activity.delivered += batch.quantity;
            this.stats.grossRevenue += gross; this.stats.freightExpense += expense; this.stats.netRevenue += net; this.stats.delivered += batch.quantity;
            this.nodeRevenue[batch.to] = (this.nodeRevenue[batch.to] ?? 0) + net;
            this.lastDeliveries.push({ to: batch.to, productId: batch.productId, quantity: batch.quantity, net });
            if (this.lastDeliveries.length > 12) this.lastDeliveries.shift();
            this.deliveries.delete(id);
        }
        const lines = this.production(), capacities = new Map();
        for (const line of lines) capacities.set(line.factoryId, (capacities.get(line.factoryId) ?? 0) + line.capacity);
        const stored = new Map();
        for (const item of this.stock.values()) stored.set(item.factoryId, (stored.get(item.factoryId) ?? 0) + item.quantity);
        for (const line of lines) {
            const quantity = Math.max(0, Math.min(line.rate, (capacities.get(line.factoryId) ?? 0) - (stored.get(line.factoryId) ?? 0)));
            if (quantity > 0) { this.addStock(line, quantity); stored.set(line.factoryId, (stored.get(line.factoryId) ?? 0) + quantity); activity.produced += quantity; this.stats.produced += quantity; }
        }
        for (const market of this.nodes.filter(n => n.kind === 'market')) for (const department of Object.keys(cargoProfiles)) {
            const key = `${market.id}|${department}`;
            this.demand.set(key, Math.min(rules.demandBuffer, (this.demand.get(key) ?? 0) + market.demand * (this.wallet.getCustomerRate?.() ?? 12) / 12));
        }
        const remaining = new Map(this.routes.map(r => { r.lastUsed = 0; return [r.id, r.capacity]; }));
        const items = [...this.stock.values()].sort((a,b) => Number(b.department === this.policy.priority) - Number(a.department === this.policy.priority) || b.value-a.value || a.productId.localeCompare(b.productId));
        const exportable = new Map([...capacities].map(([id, capacity]) => [id, Math.max(0, (stored.get(id) ?? 0) - this.policy.reserve * capacity)]));
        for (const item of items) {
            if (item.quantity < .00001 || (exportable.get(item.factoryId) ?? 0) < .00001) continue;
            const candidates = [];
            for (const market of this.nodes.filter(n => n.kind === 'market')) {
                if (!this.policy.exports && market.region !== 'canada') continue;
                const demandKey = `${market.id}|${item.department}`;
                if ((this.demand.get(demandKey) ?? 0) < .00001) continue;
                const path = this.path(item.factoryId, market.id, item.department, remaining);
                if (!path?.length) continue;
                const unitExpense = path.reduce((sum,r) => sum + this.shippingExpense(r, item.department), 0);
                const unitValue = item.value * market.prices;
                if (unitValue <= unitExpense) continue;
                candidates.push({ market, path, unitExpense, unitValue, demandKey });
            }
            candidates.sort((a,b) => (b.unitValue-b.unitExpense) - (a.unitValue-a.unitExpense) || a.market.id.localeCompare(b.market.id));
            for (const option of candidates) {
                const mass = this.profile(item.department).mass;
                const budget = Math.max(0, this.policy.freightBudget - this.expenseCommitted);
                const quantity = Math.min(item.quantity, exportable.get(item.factoryId), this.demand.get(option.demandKey),
                    ...option.path.map(r => remaining.get(r.id) / mass), option.unitExpense > 0 ? budget / option.unitExpense : Infinity);
                if (quantity < .00001) continue;
                item.quantity = Math.max(0, item.quantity - quantity); exportable.set(item.factoryId, exportable.get(item.factoryId) - quantity);
                this.demand.set(option.demandKey, Math.max(0, this.demand.get(option.demandKey) - quantity));
                this.expenseCommitted += option.unitExpense * quantity;
                for (const route of option.path) { route.lastUsed += quantity * mass; remaining.set(route.id, Math.max(0, remaining.get(route.id) - quantity * mass)); }
                const arrivesAt = Math.ceil((this.elapsed + option.path.reduce((sum,r) => sum + this.travelSeconds(r),0)) / rules.deliveryBucketSeconds) * rules.deliveryBucketSeconds;
                const batchId = `${option.market.id}|${item.productId}|${option.path.map(r=>r.id).join(',')}|${arrivesAt}`;
                const batch = this.deliveries.get(batchId);
                if (batch) {
                    batch.unitValue = (batch.unitValue*batch.quantity + option.unitValue*quantity)/(batch.quantity+quantity);
                    batch.unitExpense = (batch.unitExpense*batch.quantity + option.unitExpense*quantity)/(batch.quantity+quantity);
                    batch.quantity += quantity;
                }
                else this.deliveries.set(batchId, { from: item.factoryId, to: option.market.id, productId: item.productId, department: item.department,
                    quantity, unitValue: option.unitValue, unitExpense: option.unitExpense, arrivesAt, path: option.path.map(r=>r.id), departedAt: this.elapsed });
            }
        }
        this.recent.push(activity); if (this.recent.length > 60) this.recent.shift();
    }
    summary() {
        const duration = Math.max(1, this.recent.length);
        return { factories: new Set(this.production().map(p=>p.factoryId)).size, departments: new Set(this.production().map(p=>p.department)).size,
            productionPerMinute: this.production().reduce((s,p)=>s+p.rate*60,0),
            netPerMinute: this.recent.reduce((s,t)=>s+t.revenue,0)*60/duration,
            freightPerMinute: this.recent.reduce((s,t)=>s+t.expense,0)*60/duration,
            stock: [...this.stock.values()].reduce((s,p)=>s+p.quantity,0), inTransit: [...this.deliveries.values()].reduce((s,b)=>s+b.quantity,0),
            activeRoutes: this.routes.filter(r=>!r.paused).length,
            bottlenecks: this.routes.filter(r=>!r.paused && r.lastUsed/r.capacity > .9) };
    }
    capture() {
        return copy({ version: 1, owned: [...this.owned], routes: this.routes, stock: [...this.stock.values()], deliveries: [...this.deliveries.entries()],
            demand: [...this.demand], elapsed: this.elapsed, fraction: this.fraction, nextRouteId: this.nextRouteId,
            policy: this.policy, stats: this.stats, recent: this.recent, nodeRevenue: this.nodeRevenue,
            expenseWindow: this.expenseWindow, expenseCommitted: this.expenseCommitted, lastDeliveries: this.lastDeliveries });
    }
    restore(data) {
        // Input is validated by validateNetworkSave before it reaches the model.
        this.owned = new Set(data.owned); this.routes = copy(data.routes); this.stock = new Map(data.stock.map(item=>[`${item.factoryId}|${item.productId}`,{...item}]));
        this.deliveries = new Map(copy(data.deliveries)); this.demand = new Map(data.demand);
        for (const key of ['elapsed','fraction','nextRouteId','policy','stats','recent','nodeRevenue','expenseWindow','expenseCommitted','lastDeliveries']) this[key] = copy(data[key]);
        this.revision++;
    }
}
