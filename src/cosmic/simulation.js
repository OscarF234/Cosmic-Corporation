import { planets, planetById, departmentById, research, researchById, RULES } from "./data.js";

import { PROGRESSION, productionRate, discoveryEffort, unitValueAtLevel, valueCostPressure, breakthroughGain, breakthroughValue } from "./progression.js";
import { planetPreparations, departmentPreparations, breakthroughTracks, breakthroughIndex } from "./campaign.js";

const clone = value => JSON.parse(JSON.stringify(value));

export const freshPlanet = (config, owned = false) => ({
    owned: owned,
    transport: 1,
    engine: 1,
    nextDispatch: 4,
    departments: Object.fromEntries(config.departments.map(((id, i) => [ id, {
        owned: owned && i === 0,
        value: 1,
        speed: 1,
        mastery: 0,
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
        // Transient manufacturing readout; never saved or used to award income.
        this.productionUnits = new Map();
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
    productMastery(planetId, department, level = this.planets[planetId].departments[department].value) {
        const catalog=departmentById[department].catalog;
        let earned=0;
        while(catalog[breakthroughIndex(department,earned)]?.unlockLevel<=level)earned++;
        return Math.max(this.planets[planetId].departments[department].mastery??0,earned);
    }
    product(planetId, department, level = this.planets[planetId].departments[department].value) {
        const d = departmentById[department], product = unitValueAtLevel(level, d.catalog);
        return {
            ...product,
            price: product.price * d.saleMultiplier * planetById[planetId].factor * this.bonuses().value
                * breakthroughValue(this.productMastery(planetId,department,level))
        };
    }
    rate(planetId, department, level = this.planets[planetId].departments[department].speed) {
        return productionRate(level) * this.bonuses().production;
    }
    transport(planetId, level = this.planets[planetId].transport, engine = this.planets[planetId].engine) {
        const bonus = this.bonuses();
        return {
            // Engines still improve turnaround below the one-second simulation tick.
            capacity: 10 * 1.45 ** (level - 1) * bonus.capacity * (1 + .015 * (engine - 1)),
            seconds: planetById[planetId].trip / (1 + .12 * (level - 1)) / (1 + .08 * (engine - 1)) / bonus.speed,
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
        const transport = this.transport(planetId, upgrade?.kind === "transport" ? upgrade.level : undefined, upgrade?.kind === "engine" ? upgrade.level : undefined);
        if (upgrade?.kind === "breakthrough") for (const d of rates) if (d.id === upgrade.department) d.price *= this.breakthroughOffer(planetId, d.id).multiplier;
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
    preparationNeeds(requirements = []) {
        return requirements.flatMap(r => {
            const p = this.planets[r.planet];
            if (!p.owned) return [{ ...r, kind: 'planet', label: `Establish ${planetById[r.planet].name}` }];
            if (r.fleet) return p.transport >= r.fleet ? [] : [{ ...r, kind: 'transport', label: `${planetById[r.planet].name} cargo fleet Lv ${r.fleet}` }];
            const d = p.departments[r.department];
            if (!d.owned) return [{ ...r, kind: 'department', label: `Open ${departmentById[r.department].name}` }];
            if (r.mastery) {
                const level=departmentById[r.department].catalog[breakthroughIndex(r.department,r.mastery-1)].unlockLevel;
                return this.productMastery(r.planet,r.department)>=r.mastery?[]:[{...r,level,kind:'value',label:`${departmentById[r.department].name} Lv ${level}`}];
            }
            return d.value >= r.level ? [] : [{ ...r, kind: 'value', label: `${departmentById[r.department].name} Lv ${r.level}` }];
        });
    }
    planetOffer(planetId) {
        const p = this.planets[planetId], config = planetById[planetId];
        const needs = p.owned ? [] : this.preparationNeeds(planetPreparations[planetId]);
        const requirement = !this.canAccess(planetId) ? 'Research CURVATURE PROPULSION' : needs[0]?.label ?? '';
        return { cost: config.cost, needs, requirement, available: !requirement,
            canBuy: !p.owned && !requirement && this.money >= config.cost };
    }
    departmentOffer(planetId, department) {
        const d = this.planets[planetId]?.departments[department];
        if (!d) return { available: false, canBuy: false, requirement: 'Department unavailable' };
        const needs = d.owned ? [] : this.preparationNeeds(departmentPreparations[`${planetId}:${department}`]);
        const requirement = !this.planets[planetId].owned ? `Establish ${planetById[planetId].name}` : needs[0]?.label ?? '';
        const cost = this.departmentCost(planetId, department);
        return { cost, needs, requirement, available: !requirement, canBuy: !d.owned && !requirement && this.money >= cost };
    }
    departmentVisible(planetId, department) {
        const p = this.planets[planetId], ids = planetById[planetId].departments, index = ids.indexOf(department);
        return p.departments[department].owned || index === 0 || p.departments[ids[index - 1]].owned;
    }
    logisticsVisible(planetId) {
        const p = this.planets[planetId];
        return p.transport > 1 || p.engine > 1 || Object.values(p.departments).some(d => d.owned && d.value >= 25);
    }
    researchVisible() {
        const bakery = this.planets.venus.departments.bakery;
        return this.researched.length > 0 || bakery.owned && bakery.value >= 25;
    }
    breakthroughOffer(planetId, department) {
        const tier = this.productMastery(planetId,department);
        const catalog = departmentById[department].catalog, index = breakthroughIndex(department, tier);
        const product = catalog[index];
        if (!product) return { max: true, canBuy: false, tier };
        const names = breakthroughTracks[department].names;
        const name = names[Math.min(tier, names.length - 1)] + (tier >= names.length ? ` ${tier - names.length + 2}` : '');
        return { tier, name, product, cost:0, available:false, automatic:true, max: false, multiplier: breakthroughGain(tier),
            requirement: `Discover ${product.name} (Lv ${product.unlockLevel})`,
            canBuy: false };
    }
    // Kept for compatibility with old tooling; discoveries now grant this bonus.
    buyBreakthrough() { return false; }
    buyPlanet(planetId) {
        const p = this.planets[planetId];
        if (!p || !this.planetOffer(planetId).canBuy) return false;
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
        return PROGRESSION.departmentOpeningCosts[planetId]?.[department]
            ?? Math.round((PROGRESSION.departmentCosts[slot] ?? Infinity) * planetById[planetId].factor);
    }
    buyDepartment(planetId, department) {
        const p = this.planets[planetId], d = p?.departments[department], cost = this.departmentCost(planetId, department);
        if (!p?.owned || !d || !this.departmentOffer(planetId, department).canBuy) return false;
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
            const d = departmentById[department], p = unitValueAtLevel(level, d.catalog);
            const mastery = this.productMastery(planetId,department,level);
            return Math.ceil(Math.max(PROGRESSION.valueCostFloor, p.price * d.saleMultiplier * planetById[planetId].factor
                * breakthroughValue(mastery) * PROGRESSION.valueUpgradeCostScale * (2.5 + Math.sqrt(level) * .08)
                * valueCostPressure(level, d.catalog) * discoveryEffort(level, d.catalog) * this.bonuses().cost));
        }
        if (kind === 'engine') return Math.ceil(PROGRESSION.engineCost * PROGRESSION.engineCostGrowth ** (level - 1) * planetById[planetId].factor);
        return Math.ceil((kind === "speed" ? PROGRESSION.productionCost : PROGRESSION.fleetCost)
            * (kind === "speed" ? PROGRESSION.productionCostGrowth : PROGRESSION.fleetCostGrowth) ** (level - 1) * planetById[planetId].factor);
    }
    quote(planetId, department, kind, amount = 1) {
        const p = this.planets[planetId], d = p?.departments[department];
        const shared = kind === 'transport' || kind === 'engine';
        if (!p?.owned || ![ "value", "speed", "transport", "engine" ].includes(kind) || !shared && !d?.owned) return {
            count: 0,
            cost: 0,
            level: 0,
            max: true
        };
        const level = shared ? p[kind] : d[kind];
        const max = kind === "value" ? departmentById[department].catalog.at(-1).unlockLevel : kind === "speed" ? RULES.maxSpeed : kind === 'engine' ? RULES.maxEngine : RULES.maxTransport;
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
        const previousMastery=kind==='value'?this.productMastery(planetId,department):0;
        const milestone=kind==='value'?this.breakthroughOffer(planetId,department):null;
        this.money -= q.cost;
        if (kind === "transport" || kind === 'engine') this.planets[planetId][kind] += q.count; else this.planets[planetId].departments[department][kind] += q.count;
        this.emit({
            kind: "upgrade",
            planetId: planetId,
            department: department,
            upgrade: kind,
            count: q.count
        });
        if (kind === "value") {
            const d=this.planets[planetId].departments[department];
            d.mastery=this.productMastery(planetId,department);
            if(d.mastery>previousMastery)this.emit({kind:'breakthrough',planetId,department,name:milestone.name,
                multiplier:breakthroughValue(d.mastery)/breakthroughValue(previousMastery),automatic:true});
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
            before: kind === "transport" || kind === 'engine' ? this.transport(planetId) : kind === "value" ? this.product(planetId, department).price : this.rate(planetId, department),
            after: kind === "transport" ? this.transport(planetId, next) : kind === 'engine' ? this.transport(planetId, undefined, next) : kind === "value" ? this.product(planetId, department, next).price : this.rate(planetId, department, next)
        };
    }
    researchOffer(id) {
        const r = researchById[id], done = this.researched.includes(id);
        const missing = research.slice(0, research.findIndex(tech => tech.id === id)).filter(tech => !this.researched.includes(tech.id));
        const owned = Object.values(this.planets).filter((p => p.owned)).length;
        const requirement = done ? '' : missing.length ? `Complete earlier research: ${missing[0].name}` : this.galaxy < (r.galaxy ?? 0) ? "Requires the next galaxy" : owned < (r.planets ?? 0) ? `Establish ${r.planets} worlds` : "";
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
        const ready = this.researched.includes("commerce") && Object.values(this.planets).filter((p => p.owned)).length === planets.length && this.stats.runEarned >= PROGRESSION.prestigeMinEarned;
        const reward = Math.min(PROGRESSION.maxChartersPerPrestige, Math.max(1, Math.floor(Math.sqrt(this.stats.runEarned / PROGRESSION.prestigeRewardUnit))));
        return {
            ready: ready,
            reward: reward,
            bonus: 1 + (this.charters + reward) * .12,
            requirement: `Interstellar Commerce + all ${planets.length} worlds + $${new Intl.NumberFormat("en-US", { notation: "compact" }).format(PROGRESSION.prestigeMinEarned)} delivered this galaxy`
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
        this.productionUnits.clear();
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
                    id, d, product: this.product(config.id, id), quantity: this.rate(config.id, id)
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
            for (const { id, d, product, quantity } of outputs) {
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
                const key=`${config.id}:${id}`;
                this.productionUnits.set(key,(this.productionUnits.get(key)??0)+quantity);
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
            progressionVersion: 3,
            worldLayoutVersion: 2,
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
        for (const key of Object.keys(this.capture())) if (!["version", "progressionVersion", "worldLayoutVersion"].includes(key)) this[key] = clone(data[key]);
        this.events = [];
        this.productionUnits.clear();
    }
    frontierGoal(id) {
        if (!this.canAccess(id)) {
            const tech = research.slice(0, research.findIndex(row => row.id === 'curvature') + 1).find(row => !this.researched.includes(row.id)) ?? researchById.curvature;
            return { planetId: 'europa', kind: 'research', research: tech.id, text: `Prepare interstellar travel: ${tech.name}` };
        }
        const offer = this.planetOffer(id);
        let need = offer.needs[0];
        while (need?.kind === 'department') {
            const preparation = this.departmentOffer(need.planet, need.department).needs[0];
            if (!preparation) break;
            need = preparation;
        }
        if (need) return { planetId: need.planet, department: need.department, targetLevel: need.level ?? need.fleet, kind: need.kind, text: `Prepare ${planetById[id].name}: ${need.label}` };
        return { planetId: id, kind: 'planet', text: `Establish ${planetById[id].name} / $${offer.cost.toLocaleString('en-US')}` };
    }
    nextGoal() {
        const target = (planetId, department, level) => ({ planetId, department, targetLevel: level, kind: 'value', text: `${departmentById[department].name}: discover ${this.product(planetId, department, level).name} at Lv ${level}` });
        const venus = this.planets.venus;
        if (venus.departments.fruit.value < 25) return target('venus', 'fruit', 25);
        if (!venus.departments.bakery.owned) return { planetId: 'venus', department: 'bakery', kind: 'department', text: 'Open Golden Crust' };
        if (venus.departments.bakery.value < 75) return target('venus', 'bakery', 75);
        for (const id of ['mars', 'europa']) {
            if (this.planets[id].owned) continue;
            return this.frontierGoal(id);
        }
        const europa = this.planets.europa;
        if (europa.departments.beverage.value < 50) return target('europa', 'beverage', 50);
        if (!europa.departments.frost.owned) return { planetId: 'europa', department: 'frost', kind: 'department', text: 'Open Frost & Freeze' };
        if (europa.departments.frost.value < 75) return target('europa', 'frost', 75);
        if (europa.departments.beverage.value < 100) return target('europa', 'beverage', 100);
        if (!europa.departments.toy.owned) return { planetId: 'europa', department: 'toy', kind: 'department', text: 'Open Toy Galaxy' };
        for (const config of planets.filter(p => this.planets[p.id].owned)) for (const id of config.departments) {
            if (!this.planets[config.id].departments[id].owned) return { planetId: config.id, department: id, kind: 'department', text: `Open ${departmentById[id].name}` };
        }
        const world = planets.find(p => !this.planets[p.id].owned);
        if (world) return this.frontierGoal(world.id);
        const comeback = planets.filter(p => this.planets[p.id].owned).flatMap(p => p.departments.map(id => ({
            planet: p.id, id, d: this.planets[p.id].departments[id], offer: this.breakthroughOffer(p.id, id)
        }))).filter(row => !row.offer.max).sort((a, b) => a.d.mastery - b.d.mastery)[0];
        if (comeback) return target(comeback.planet,comeback.id,comeback.offer.product.unlockLevel);
        const p = this.progress('venus', 'fruit');
        return p.next ? target('venus', 'fruit', p.next.unlockLevel) : { planetId: 'venus', department: 'bakery', text: 'All product breakthroughs completed' };
    }
    progress(planetId, department) {
        const level = this.planets[planetId].departments[department].value, catalog = departmentById[department].catalog;
        const current = this.product(planetId, department), index = catalog.findIndex(p => p.id === current.id), next = catalog[index + 1] ?? null;
        return { current, next, fraction: next ? Math.max(0, Math.min(1, (level - current.unlockLevel) / (next.unlockLevel - current.unlockLevel))) : 1 };
    }
}
