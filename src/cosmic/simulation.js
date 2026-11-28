import { planets, planetById, departmentById, researchById, RULES } from "./data.js";

import { productAtLevel, fruitProgress } from "../game/data/products.js";

const clone = value => JSON.parse(JSON.stringify(value));

export const freshPlanet = (config, owned = false) => ({
    owned: owned,
    transport: 1,
    nextDispatch: 4,
    departments: Object.fromEntries(config.departments.map(((id, i) => [ id, {
        owned: owned && i === 0,
        value: 1,
        speed: 1,
        stock: []
    } ])))
});

// Deterministic one-second aggregate simulation. Ship sprites never award cash.

export class CosmicSimulation {
    constructor() {
        this.money = RULES.startingCash;
        this.elapsed = 0;
        this.fraction = 0;
        this.galaxy = 0;
        this.charters = 0;
        this.researched = [];
        this.discoveries = [];
        this.planets = Object.fromEntries(planets.map(((p, i) => [ p.id, freshPlanet(p, i === 0) ])));
        this.cargo = [];
        this.nextCargoId = 1;
        this.recent = [];
        this.events = [];
        this.stats = {
            produced: 0,
            shipped: 0,
            delivered: 0,
            earned: 0,
            runEarned: 0
        };
        this.remember("fruit", "apple");
    }
    emit(event) {
        this.events.push(event);
        if (this.events.length > 64) this.events.shift();
    }
    drainEvents() {
        const result = this.events;
        this.events = [];
        return result;
    }
    remember(department, productId) {
        const key = `${department}:${productId}`;
        if (!this.discoveries.includes(key)) this.discoveries.push(key);
    }
    bonuses() {
        const result = {
            production: 1,
            value: 1 + this.charters * .12,
            capacity: 1,
            speed: 1,
            cost: 1
        };
        for (const id of this.researched) for (const [key, value] of Object.entries(researchById[id].effects)) result[key] *= value;
        return result;
    }
    product(planetId, department, level = this.planets[planetId].departments[department].value) {
        const d = departmentById[department], product = productAtLevel(level, d.catalog);
        return {
            ...product,
            price: product.price * d.saleMultiplier * planetById[planetId].factor * this.bonuses().value
        };
    }
    rate(planetId, department, level = this.planets[planetId].departments[department].speed) {
        return .7 * 1.22 ** (level - 1) * this.bonuses().production;
    }
    transport(planetId, level = this.planets[planetId].transport) {
        const bonus = this.bonuses();
        return {
            capacity: 10 * 1.45 ** (level - 1) * bonus.capacity,
            seconds: Math.max(2, Math.round(planetById[planetId].trip / (1 + .12 * (level - 1)) / bonus.speed)),
            interval: Math.max(1, Math.round(4 / (1 + .06 * (level - 1))))
        };
    }
    projected(planetId, upgrade = null) {
        const p = this.planets[planetId];
        if (!p.owned) return 0;
        const active = Object.entries(p.departments).filter((([, d]) => d.owned));
        const rates = active.map((([id]) => ({
            id: id,
            rate: this.rate(planetId, id, upgrade?.department === id && upgrade.kind === "speed" ? upgrade.level : undefined),
            price: this.product(planetId, id, upgrade?.department === id && upgrade.kind === "value" ? upgrade.level : undefined).price
        })));
        const transport = this.transport(planetId, upgrade?.kind === "transport" ? upgrade.level : undefined);
        let remaining = transport.capacity / transport.interval;
        const share = remaining / Math.max(1, rates.length);
        for (const d of rates) {
            d.shipped = Math.min(d.rate, share);
            remaining -= d.shipped;
        }
        for (const d of rates) {
            const extra = Math.min(d.rate - d.shipped, remaining);
            d.shipped += extra;
            remaining -= extra;
        }
        return rates.reduce(((n, d) => n + d.shipped * d.price), 0);
    }
    report(planetId) {
        const p = this.planets[planetId], stock = Object.values(p.departments).flatMap((d => d.stock));
        const duration = Math.max(1, this.recent.length);
        return {
            waiting: stock.reduce(((n, s) => n + s.quantity), 0),
            waitingValue: stock.reduce(((n, s) => n + s.value), 0),
            inTransit: this.cargo.filter((c => c.planetId === planetId)).reduce(((n, c) => n + c.quantity), 0),
            deliveredRate: this.recent.reduce(((n, r) => n + (r.planets[planetId] ?? 0)), 0) / duration,
            projected: this.projected(planetId),
            transport: this.transport(planetId)
        };
    }
    deliveredRate() {
        return this.recent.reduce(((n, r) => n + r.earned), 0) / Math.max(1, this.recent.length);
    }
    canAccess(planetId) {
        return planetById[planetId].system === "sol" || this.researched.includes("curvature");
    }
    planetCost(planetId) {
        return planetById[planetId].cost;
    }
    buyPlanet(planetId) {
        const p = this.planets[planetId];
        if (!p || p.owned || !this.canAccess(planetId) || this.money < this.planetCost(planetId)) return false;
        this.money -= this.planetCost(planetId);
        this.planets[planetId] = freshPlanet(planetById[planetId], true);
        this.planets[planetId].nextDispatch = this.elapsed + 4;
        const department = planetById[planetId].departments[0];
        this.remember(department, this.product(planetId, department).id);
        this.emit({
            kind: "planet",
            planetId: planetId
        });
        return true;
    }
    departmentCost(planetId, department) {
        const slot = planetById[planetId].departments.indexOf(department);
        return Math.round((slot === 0 ? 80 : slot === 1 ? 140 : 400) * planetById[planetId].factor);
    }
    buyDepartment(planetId, department) {
        const p = this.planets[planetId], d = p?.departments[department], cost = this.departmentCost(planetId, department);
        if (!p?.owned || !d || d.owned || this.money < cost) return false;
        this.money -= cost;
        d.owned = true;
        this.remember(department, this.product(planetId, department).id);
        this.emit({
            kind: "department",
            planetId: planetId,
            department: department
        });
        return true;
    }
    upgradeCost(planetId, department, kind, level) {
        if (kind === "value") {
            const d = departmentById[department], p = productAtLevel(level, d.catalog);
            return Math.ceil(p.price * d.saleMultiplier * planetById[planetId].factor * (2.4 + Math.sqrt(level) * .12) * this.bonuses().cost);
        }
        return Math.ceil((kind === "speed" ? 40 : 60) * (kind === "speed" ? 1.7 : 1.8) ** (level - 1) * planetById[planetId].factor);
    }
    quote(planetId, department, kind, amount = 1) {
        const p = this.planets[planetId], d = p?.departments[department];
        if (!p?.owned || ![ "value", "speed", "transport" ].includes(kind) || kind !== "transport" && !d?.owned) return {
            count: 0,
            cost: 0,
            level: 0,
            max: true
        };
        const level = kind === "transport" ? p.transport : d[kind];
        const max = kind === "value" ? departmentById[department].catalog.at(-1).unlockLevel : kind === "speed" ? RULES.maxSpeed : RULES.maxTransport;
        let cost = 0, count = 0;
        const limit = amount === "max" ? max - level : Math.min(max - level, [ 1, 10, 100 ].includes(amount) ? amount : 1);
        while (count < limit) {
            const next = this.upgradeCost(planetId, department, kind, level + count);
            if (amount === "max" && cost + next > this.money) break;
            cost += next;
            count++;
        }
        return {
            level: level,
            count: count,
            cost: cost,
            nextLevel: level + count,
            max: level >= max,
            canBuy: count > 0 && cost <= this.money
        };
    }
    buyUpgrade(planetId, department, kind, amount = 1) {
        const q = this.quote(planetId, department, kind, amount);
        if (!q.canBuy) return false;
        const previous = department ? this.product(planetId, department) : null;
        this.money -= q.cost;
        if (kind === "transport") this.planets[planetId].transport += q.count; else this.planets[planetId].departments[department][kind] += q.count;
        this.emit({
            kind: "upgrade",
            planetId: planetId,
            department: department,
            upgrade: kind,
            count: q.count
        });
        if (kind === "value") {
            const product = this.product(planetId, department);
            for (const entry of departmentById[department].catalog) if (entry.unlockLevel <= q.nextLevel) this.remember(department, entry.id);
            if (product.id !== previous.id) this.emit({
                kind: "product",
                planetId: planetId,
                department: department,
                product: product,
                previous: previous,
                rate: this.rate(planetId, department)
            });
        }
        return true;
    }
    upgradeOffer(planetId, department, kind, amount = 1) {
        const q = this.quote(planetId, department, kind, amount), next = q.nextLevel ?? q.level;
        return {
            ...q,
            projectedBefore: this.projected(planetId),
            projectedAfter: this.projected(planetId, {
                department: department,
                kind: kind,
                level: next
            }),
            before: kind === "transport" ? this.transport(planetId) : kind === "value" ? this.product(planetId, department).price : this.rate(planetId, department),
            after: kind === "transport" ? this.transport(planetId, next) : kind === "value" ? this.product(planetId, department, next).price : this.rate(planetId, department, next)
        };
    }
    researchOffer(id) {
        const r = researchById[id], done = this.researched.includes(id);
        const missing = r.requires.filter((req => !this.researched.includes(req)));
        const owned = Object.values(this.planets).filter((p => p.owned)).length;
        const requirement = missing.length ? `Requires ${missing.map((key => researchById[key].name)).join(" + ")}` : this.galaxy < (r.galaxy ?? 0) ? "Requires the next galaxy" : owned < (r.planets ?? 0) ? `Establish ${r.planets} worlds` : "";
        return {
            ...r,
            done: done,
            requirement: requirement,
            available: !done && !requirement,
            canBuy: !done && !requirement && this.money >= r.cost
        };
    }
    buyResearch(id) {
        const offer = this.researchOffer(id);
        if (!offer.canBuy) return false;
        this.money -= offer.cost;
        this.researched.push(id);
        this.emit({
            kind: id === "curvature" ? "milestone" : "research",
            research: id
        });
        return true;
    }
    prestigeOffer() {
        const ready = this.researched.includes("commerce") && Object.values(this.planets).filter((p => p.owned)).length === planets.length && this.stats.runEarned >= 1e7;
        const reward = Math.max(1, Math.floor(Math.sqrt(this.stats.runEarned / 1e6)));
        return {
            ready: ready,
            reward: reward,
            bonus: 1 + (this.charters + reward) * .12,
            requirement: "Interstellar Commerce + all 6 worlds + $10M delivered this galaxy"
        };
    }
    prestige() {
        const offer = this.prestigeOffer();
        if (!offer.ready) return false;
        this.charters += offer.reward;
        this.galaxy++;
        this.money = RULES.startingCash;
        this.cargo = [];
        this.recent = [];
        this.events = [];
        this.planets = Object.fromEntries(planets.map(((p, i) => [ p.id, freshPlanet(p, i === 0) ])));
        this.planets.venus.nextDispatch = this.elapsed + 4;
        this.stats.runEarned = 0;
        this.emit({
            kind: "prestige",
            reward: offer.reward
        });
        return true;
    }
    advance(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return;
        this.fraction += seconds;
        if (this.fraction + 1e-9 < 1) return;
        // No purchases can occur inside this synchronous replay. Compute the
        // unchanged recipes/rates once, instead of once per offline second.
        const plan = this.productionPlan();
        while (this.fraction + 1e-9 >= 1) {
            this.tick(plan);
            this.fraction -= 1;
        }
        this.fraction = Math.max(0, this.fraction);
    }
    productionPlan() {
        return planets.filter(config => this.planets[config.id].owned).map(config => {
            const planet = this.planets[config.id];
            return {
                config, planet, transport: this.transport(config.id),
                outputs: Object.entries(planet.departments).filter(([, d]) => d.owned).map(([id, d]) => ({
                    d, product: this.product(config.id, id), quantity: this.rate(config.id, id)
                }))
            };
        });
    }
    tick(plan = this.productionPlan()) {
        this.elapsed++;
        const activity = {
            earned: 0,
            planets: {}
        };
        for (let i = this.cargo.length - 1; i >= 0; i--) {
            const c = this.cargo[i];
            if (c.arrivesAt > this.elapsed) continue;
            this.money += c.value;
            this.stats.earned += c.value;
            this.stats.runEarned += c.value;
            this.stats.delivered += c.quantity;
            activity.earned += c.value;
            activity.planets[c.planetId] = (activity.planets[c.planetId] ?? 0) + c.value;
            this.emit({
                kind: "delivery",
                planetId: c.planetId,
                value: c.value,
                quantity: c.quantity
            });
            this.cargo.splice(i, 1);
        }
        for (const { config, planet, transport, outputs } of plan) {
            for (const { d, product, quantity } of outputs) {
                let lot = d.stock.find((s => s.productId === product.id));
                if (!lot) {
                    lot = {
                        productId: product.id,
                        quantity: 0,
                        value: 0
                    };
                    d.stock.push(lot);
                }
                lot.quantity += quantity;
                lot.value += quantity * product.price;
                this.stats.produced += quantity;
            }
            if (this.elapsed >= planet.nextDispatch) {
                this.dispatch(config.id, transport);
                planet.nextDispatch = this.elapsed + transport.interval;
            }
        }
        this.recent.push(activity);
        if (this.recent.length > 60) this.recent.shift();
    }
    dispatch(planetId, transport = this.transport(planetId)) {
        const p = this.planets[planetId], items = [];
        const ready = Object.entries(p.departments).filter((([, d]) => d.owned && d.stock.some((s => s.quantity > 1e-9))));
        if (!ready.length) return;
        let remaining = transport.capacity;
        // Fair first pass; a second pass lets busy departments use unused space.
        for (let pass = 0; pass < 2; pass++) for (const [department, d] of ready) {
            let allowance = pass === 0 ? transport.capacity / ready.length : remaining;
            for (const lot of d.stock) {
                const quantity = Math.min(lot.quantity, allowance, remaining);
                if (quantity <= 1e-9) continue;
                const value = lot.value * quantity / lot.quantity;
                items.push({
                    department: department,
                    productId: lot.productId,
                    quantity: quantity,
                    value: value
                });
                lot.quantity = Math.max(0, lot.quantity - quantity);
                lot.value = Math.max(0, lot.value - value);
                remaining -= quantity;
                allowance -= quantity;
            }
            d.stock = d.stock.filter((s => s.quantity > 1e-9));
        }
        const quantity = items.reduce(((n, s) => n + s.quantity), 0), value = items.reduce(((n, s) => n + s.value), 0);
        if (!quantity) return;
        const batch = {
            id: this.nextCargoId++,
            planetId: planetId,
            departedAt: this.elapsed,
            arrivesAt: this.elapsed + transport.seconds,
            quantity: quantity,
            value: value,
            items: items
        };
        this.cargo.push(batch);
        this.stats.shipped += quantity;
        this.emit({
            kind: "departure",
            planetId: planetId,
            quantity: quantity
        });
    }
    capture() {
        return clone({
            version: 1,
            money: this.money,
            elapsed: this.elapsed,
            fraction: this.fraction,
            galaxy: this.galaxy,
            charters: this.charters,
            researched: this.researched,
            discoveries: this.discoveries,
            planets: this.planets,
            cargo: this.cargo,
            nextCargoId: this.nextCargoId,
            recent: this.recent,
            stats: this.stats
        });
    }
    restore(data) {
        for (const key of Object.keys(this.capture())) if (key !== "version") this[key] = clone(data[key]);
        this.events = [];
    }
    progress(planetId, department) {
        return fruitProgress(this.planets[planetId].departments[department].value, departmentById[department].catalog);
    }
}
