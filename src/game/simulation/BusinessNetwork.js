import { HOME_FACTORY_ID, STARTER_MARKET_ID, validatePlanetHubs } from '../data/planets.js';
import { networkLocations, transportTechnologies, cargoProfiles, NETWORK_RULES as rules, distanceKm, CURVATURE_PROPULSION } from '../data/businessNetwork.js';
import { MarketEconomy } from './MarketEconomy.js';
import { ShippingAssignments } from './ShippingAssignments.js';
import { departments } from '../data/departments.js';
import { cheapestPath } from './networkGraph.js';

const finite = (v, fallback = 0) => Number.isFinite(v) ? Math.max(0, v) : fallback;
const copy = value => JSON.parse(JSON.stringify(value));

// One-second deterministic stock/flow simulation. A delivery is an aggregated
// accounting batch, not a physical vehicle. Map animations never call this code.
export class BusinessNetwork {
    constructor(wallet, production = () => [], marketOptions = {}) {
        this.wallet = wallet; this.production = production;
        this.markets = new MarketEconomy(marketOptions);
        this.assignments = new ShippingAssignments();
        this.marketAccounts = {}; this.factoryAccounts = {};
        this.lastWallTime = marketOptions.clockOrigin ?? 0; this.pendingOffline = 0;
        this.nodes = networkLocations.map(node => ({ ...node }));
        validatePlanetHubs(this.nodes);
        this.owned = new Set([HOME_FACTORY_ID]); this.routes = [];
        this.stock = new Map(); this.deliveries = new Map(); this.demand = new Map();
        this.elapsed = 0; this.fraction = 0; this.nextRouteId = 1;
        this.policy = { exports: true, freightBudget: rules.startingFreightBudget, priority: 'balanced', reserve: 0 };
        this.stats = { produced: 0, delivered: 0, grossRevenue: 0, freightExpense: 0, operatingExpense: 0, importExpense: 0, netRevenue: 0 };
        this.recent = []; this.nodeRevenue = {}; this.expenseWindow = 0; this.expenseCommitted = 0;
        this.lastDeliveries = []; this.revision = 0;
        // Bounded, disposable presentation events. Never saved or used by economy.
        this.feedback = new Map();
        this.routes.push({ id: 'home-market', from: HOME_FACTORY_ID, to: STARTER_MARKET_ID, technology: 'shuttle', quality: 1,
            refrigerated: true, distance: distanceKm(this.node(HOME_FACTORY_ID), this.node(STARTER_MARKET_ID)), capacity: 1,
            invested: 0, paused: false, builtin: true, lastUsed: 0 });
        for (const department of Object.keys(cargoProfiles)) this.assignSupplier({factoryId:HOME_FACTORY_ID,marketId:STARTER_MARKET_ID,department,mode:'excess',priority:0});
    }
    node(id) { return this.nodes.find(node => node.id === id); }
    emitFeedback(kind, data) {
        const key=`${kind}|${data.factoryId}|${data.productId}|${data.displayIndex??''}`;
        const previous=this.feedback.get(key);
        this.feedback.set(key,{...data,kind,at:this.elapsed,
            quantity:(previous?.quantity??0)+data.quantity,net:(previous?.net??0)+(data.net??0)});
        if(this.feedback.size>96)this.feedback.delete(this.feedback.keys().next().value);
    }
    drainFeedback() { const events=[...this.feedback.values()];this.feedback.clear();return events; }
    profile(department) { return cargoProfiles[department] ?? { mass: 1, refrigerated: false, handling: 1 }; }
    active(node) { return node && ((node.kind === 'market' && !node.accessCost) || this.owned.has(node.id)); }
    connected(id) {
        return this.nodes.filter(n=>n.kind==='factory'&&this.owned.has(n.id)).some(factory=>id===factory.id||!!cheapestPath(factory.id,id,this.routes.map(r=>({...r,paused:false})),()=>1));
    }
    buyHub(id) {
        const node = this.node(id);
        if (!node || !(node.kind==='market'&&node.accessCost) || this.owned.has(id) || this.wallet.money < node.accessCost) return false;
        this.wallet.money -= node.accessCost; this.owned.add(id); this.revision++; return true;
    }
    quote(fromId, toId, options = {}, cargo = { department: 'fruit', value: 5 }, quantity = 10) {
        const from = this.node(fromId), to = this.node(toId), technology = options.technology ?? 'shuttle';
        const tech = transportTechnologies[technology], quality = Math.max(1, Math.min(3, Math.floor(options.quality ?? 1)));
        const refrigerated = options.refrigerated === true;
        const fail = reason => ({ valid: false, reason });
        if (!Number.isFinite(quality) || !Number.isFinite(quantity) || quantity <= 0) return fail('Choose a valid vehicle tier and shipment size.');
        if (!from || !to || from === to || !Object.hasOwn(transportTechnologies, technology)) return fail('Choose two different locations and a transport technology.');
        if (from.system !== to.system) return fail(`Interstellar trade requires ${CURVATURE_PROPULSION}.`);
        if (!this.active(from) || !this.active(to)) return fail('Purchase destination access before connecting it.');
        if (!this.connected(fromId)) return fail('Start from an established colony or connected destination.');
        if (this.routes.some(r => [r.from,r.to].includes(fromId) && [r.from,r.to].includes(toId))) return fail('Infrastructure already connects these locations. Select that route to upgrade it.');
        const distance = distanceKm(from, to);
        if(distance>tech.maxDistance)return fail('Beyond this vehicle range. Choose a freighter or express courier.');
        const route = { from: fromId, to: toId, technology, quality, refrigerated, distance, capacity: tech.capacity * quality };
        const cost = Math.ceil((tech.baseCost + distance * tech.costPerKm) * (1 + (quality - 1) * .55) + (refrigerated ? 65 : 0));
        const unitExpense = this.shippingExpense(route, cargo.department);
        const unitValue = finite(cargo.value, 5) * (to.kind==='market' ? this.markets.snapshot(to,cargo.department,this.elapsed).priceModifier : 1);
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
            existing.operatingCost = ((existing.operatingCost??0)*existing.quantity + (line.operatingCost??0)*quantity) / Math.max(.00001,existing.quantity+quantity);
            existing.quantity += quantity;
        } else this.stock.set(id, { factoryId: line.factoryId, productId: line.productId, department: line.department, value: line.value, operatingCost: line.operatingCost??0, quantity });
    }
    inventory(factoryId = HOME_FACTORY_ID) { return [...this.stock.values()].filter(s => s.factoryId === factoryId); }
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
    assignSupplier(settings) { const ok=this.assignments.set(this,settings); if(ok)this.revision++; return ok; }
    removeAssignment(id) { const ok=this.assignments.remove(id);if(ok)this.revision++;return ok; }
    shipmentQuote(factoryId,marketId,department,productId=null) {
        const market=this.node(marketId), lines=this.production().filter(p=>p.factoryId===factoryId&&p.department===department&&(!productId||p.productId===productId));
        const stock=this.inventory(factoryId).filter(p=>p.department===department&&(!productId||p.productId===productId)&&p.quantity>0);
        const item=lines[0]??stock[0];
        if(!market||market.kind!=='market'||!item)return {available:false,reason:'This factory has no production or inventory for this selection.'};
        const path=this.path(factoryId,marketId,department), snapshot=this.markets.snapshot(market,department,this.elapsed);
        if(!path?.length)return {available:false,sell:item.value*snapshot.priceModifier,reason:this.profile(department).refrigerated?'Needs a connected refrigerated freight path.':'Construct an active freight connection first.'};
        const sell=item.value*snapshot.priceModifier,shipping=path.reduce((sum,r)=>sum+this.shippingExpense(r,department),0),operating=item.operatingCost??0,imports=sell*snapshot.importRate;
        return {available:true,sell,shipping,operating,imports,net:sell-shipping-operating-imports,
            capacity:Math.min(...path.map(r=>r.capacity/this.profile(department).mass)),seconds:path.reduce((sum,r)=>sum+this.travelSeconds(r),0),path:path.map(r=>r.id),productionPerMinute:lines.reduce((s,p)=>s+p.rate*60,0)};
    }
    marketReport(marketId) {
        const market=this.node(marketId);if(market?.kind!=='market')return null;
        const suppliers=this.assignments.items.filter(a=>a.marketId===marketId);
        return {market,event:this.markets.event(market,this.elapsed),accounts:this.marketAccounts[marketId]??{},suppliers,
            imports:[...this.deliveries.values()].filter(b=>b.to===marketId),
            categories:departments.map(d=>({department:d.type,name:d.name,...this.markets.snapshot(market,d.type,this.elapsed),
                quote:this.shipmentQuote(HOME_FACTORY_ID,marketId,d.type)}))};
    }
    overview() {
        const markets=this.nodes.filter(n=>n.kind==='market');
        return { ...this.summary(),factories:[...new Set(this.production().map(p=>p.factoryId))].map(id=>({id,name:this.node(id)?.name??id,...this.factoryAccounts[id]})),
            bestMarkets:markets.map(n=>({id:n.id,name:n.name,net:this.marketAccounts[n.id]?.net??0})).sort((a,b)=>b.net-a.net),
            underserved:markets.map(n=>{const assigned=this.assignments.items.filter(a=>a.marketId===n.id);const wanted=this.production().reduce((sum,p)=>sum+this.markets.snapshot(n,p.department,this.elapsed).rate,0);
                const actual=this.recent.reduce((sum,r)=>sum+(r.markets?.[n.id]??0),0)/Math.max(1,this.recent.length);
                return{id:n.id,name:n.name,unserved:Math.max(0,wanted-actual),assigned:assigned.length};}).sort((a,b)=>b.unserved-a.unserved),
            events:markets.map(m=>({market:m,event:this.markets.event(m,this.elapsed)})).filter(e=>e.event)};
    }
    queueOffline(nowSeconds) {
        if(this.lastWallTime>0)this.pendingOffline+=Math.max(0,nowSeconds-this.lastWallTime);
        this.lastWallTime=nowSeconds;
    }
    processOffline(maxSeconds=600) {
        const seconds=Math.min(this.pendingOffline,maxSeconds);if(seconds>0)this.advance(seconds);
        this.pendingOffline=Math.max(0,this.pendingOffline-seconds);return this.pendingOffline;
    }
    settle(batch,activity) {
        const gross=batch.quantity*batch.unitValue,freight=batch.quantity*batch.unitExpense,
            operating=batch.quantity*(batch.unitOperatingCost??0),imports=batch.quantity*(batch.unitImportCost??0),net=gross-freight-operating-imports;
        this.wallet.money+=net;this.wallet.sales+=batch.quantity;
        activity.revenue+=net;activity.expense+=freight+operating+imports;activity.freight+=freight;activity.delivered+=batch.quantity;
        activity.markets[batch.to]=(activity.markets[batch.to]??0)+batch.quantity;
        activity.departments[batch.department]=(activity.departments[batch.department]??0)+net;
        this.emitFeedback('sold',{factoryId:batch.from,department:batch.department,productId:batch.productId,quantity:batch.quantity,net});
        this.stats.grossRevenue+=gross;this.stats.freightExpense+=freight;this.stats.operatingExpense+=operating;this.stats.importExpense+=imports;this.stats.netRevenue+=net;this.stats.delivered+=batch.quantity;
        this.nodeRevenue[batch.to]=(this.nodeRevenue[batch.to]??0)+net;
        const changes={gross,freight,operating,imports,net,units:batch.quantity};
        for(const [accounts,key]of [[this.marketAccounts,batch.to],[this.factoryAccounts,batch.from]]){
            const account=accounts[key]??={gross:0,freight:0,operating:0,imports:0,net:0,units:0};
            for(const [field,amount]of Object.entries(changes))account[field]+=amount;
        }
        this.lastDeliveries.push({to:batch.to,productId:batch.productId,quantity:batch.quantity,net});if(this.lastDeliveries.length>12)this.lastDeliveries.shift();
    }
    tick() {
        this.elapsed++;
        const activity={revenue:0,expense:0,freight:0,produced:0,delivered:0,markets:{},departments:{}};
        if(Math.floor(this.elapsed/60)!==this.expenseWindow){this.expenseWindow=Math.floor(this.elapsed/60);this.expenseCommitted=0;}
        for(const [id,batch]of this.deliveries)if(batch.arrivesAt<=this.elapsed){this.settle(batch,activity);this.deliveries.delete(id);}
        const lines=this.production(),capacities=new Map(),stored=new Map();
        for(const line of lines)capacities.set(line.factoryId,(capacities.get(line.factoryId)??0)+line.capacity);
        for(const item of this.stock.values())stored.set(item.factoryId,(stored.get(item.factoryId)??0)+item.quantity);
        for(const line of lines){
            const quantity=Math.max(0,Math.min(line.rate,(capacities.get(line.factoryId)??0)-(stored.get(line.factoryId)??0)));
            if(quantity>0){this.addStock(line,quantity);stored.set(line.factoryId,(stored.get(line.factoryId)??0)+quantity);activity.produced+=quantity;this.stats.produced+=quantity;
                this.emitFeedback('produced',{factoryId:line.factoryId,department:line.department,productId:line.productId,shopIndex:line.shopIndex,displayIndex:line.displayIndex,quantity});}
        }
        const markets=this.nodes.filter(n=>n.kind==='market');
        for(const market of markets)for(const department of Object.keys(cargoProfiles)){
            const key=`${market.id}|${department}`,snapshot=this.markets.snapshot(market,department,this.elapsed);
            this.demand.set(key,Math.min(rules.demandBuffer,snapshot.remaining,(this.demand.get(key)??0)+snapshot.rate*(this.wallet.getCustomerRate?.()??12)/12));
        }
        const remaining=new Map(this.routes.map(r=>{r.lastUsed=0;return[r.id,r.capacity];}));
        const exportable=new Map([...capacities].map(([id,capacity])=>[id,Math.max(0,(stored.get(id)??0)-this.policy.reserve*capacity)]));
        for(const assignment of this.assignments.items)this.assignments.available(assignment,this.elapsed,lines);
        const opportunities=[];
        for(const item of this.stock.values()){
            if(item.quantity<.00001)continue;
            for(const assignment of this.assignments.matching(item)){
                const market=this.node(assignment.marketId);if(!market||(!this.policy.exports&&market.region!==this.node(item.factoryId)?.region))continue;
                const path=this.path(item.factoryId,market.id,item.department);if(!path?.length)continue;
                const snapshot=this.markets.snapshot(market,item.department,this.elapsed),sell=item.value*snapshot.priceModifier;
                const score=sell*(1-snapshot.importRate)-(item.operatingCost??0)-path.reduce((sum,r)=>sum+this.shippingExpense(r,item.department),0);
                opportunities.push({item,assignment,market,score});
            }
        }
        opportunities.sort((a,b)=>Number(a.assignment.mode==='excess')-Number(b.assignment.mode==='excess')||b.assignment.priority-a.assignment.priority
            ||Number(b.item.department===this.policy.priority)-Number(a.item.department===this.policy.priority)||b.score-a.score||a.assignment.id.localeCompare(b.assignment.id)||a.item.productId.localeCompare(b.item.productId));
        for(const {item,assignment,market}of opportunities){
            const demandKey=`${market.id}|${item.department}`,snapshot=this.markets.snapshot(market,item.department,this.elapsed),path=this.path(item.factoryId,market.id,item.department,remaining);
            if(!path?.length)continue;
            const unitExpense=path.reduce((sum,r)=>sum+this.shippingExpense(r,item.department),0),unitValue=item.value*snapshot.priceModifier,
                unitOperatingCost=item.operatingCost??0,unitImportCost=unitValue*snapshot.importRate,profit=unitValue-unitExpense-unitOperatingCost-unitImportCost;
            if(profit<=0||profit<assignment.minProfit)continue;
            const mass=this.profile(item.department).mass,budget=Math.max(0,this.policy.freightBudget-this.expenseCommitted);
            const quantity=Math.min(item.quantity,exportable.get(item.factoryId)??0,this.demand.get(demandKey)??0,snapshot.remaining,
                this.assignments.available(assignment,this.elapsed,lines),...path.map(r=>remaining.get(r.id)/mass),unitExpense>0?budget/unitExpense:Infinity);
            if(quantity<.00001)continue;
            item.quantity=Math.max(0,item.quantity-quantity);exportable.set(item.factoryId,exportable.get(item.factoryId)-quantity);
            this.demand.set(demandKey,Math.max(0,this.demand.get(demandKey)-quantity));this.markets.reserve(market,item.department,quantity,this.elapsed);
            assignment.shipped+=quantity;this.expenseCommitted+=unitExpense*quantity;
            this.emitFeedback('shipped',{factoryId:item.factoryId,department:item.department,productId:item.productId,quantity});
            for(const route of path){route.lastUsed+=quantity*mass;remaining.set(route.id,Math.max(0,remaining.get(route.id)-quantity*mass));}
            const arrivesAt=Math.ceil((this.elapsed+path.reduce((sum,r)=>sum+this.travelSeconds(r),0))/rules.deliveryBucketSeconds)*rules.deliveryBucketSeconds;
            const batchId=`${item.factoryId}|${market.id}|${item.productId}|${path.map(r=>r.id).join(',')}|${arrivesAt}`,batch=this.deliveries.get(batchId);
            if(batch){for(const [key,value]of Object.entries({unitValue,unitExpense,unitOperatingCost,unitImportCost}))batch[key]=((batch[key]??0)*batch.quantity+value*quantity)/(batch.quantity+quantity);batch.quantity+=quantity;}
            else this.deliveries.set(batchId,{from:item.factoryId,to:market.id,productId:item.productId,department:item.department,quantity,unitValue,unitExpense,unitOperatingCost,unitImportCost,arrivesAt,path:path.map(r=>r.id),departedAt:this.elapsed});
        }
        this.recent.push(activity);if(this.recent.length>60)this.recent.shift();
    }
    summary() {
        const duration = Math.max(1, this.recent.length);
        return { factories: new Set(this.production().map(p=>p.factoryId)).size, departments: new Set(this.production().map(p=>p.department)).size,
            productionPerMinute: this.production().reduce((s,p)=>s+p.rate*60,0),
            netPerMinute: this.recent.reduce((s,t)=>s+t.revenue,0)*60/duration,
            freightPerMinute: this.recent.reduce((s,t)=>s+(t.freight??t.expense),0)*60/duration,
            stock: [...this.stock.values()].reduce((s,p)=>s+p.quantity,0), inTransit: [...this.deliveries.values()].reduce((s,b)=>s+b.quantity,0),
            activeRoutes: this.routes.filter(r=>!r.paused).length,
            bottlenecks: this.routes.filter(r=>!r.paused && r.lastUsed/r.capacity > .9) };
    }
    capture() {
        return copy({ version: 3, markets:this.markets.capture(), assignments:this.assignments.capture(), marketAccounts:this.marketAccounts, factoryAccounts:this.factoryAccounts, lastWallTime:this.lastWallTime, pendingOffline:this.pendingOffline, owned: [...this.owned], routes: this.routes, stock: [...this.stock.values()], deliveries: [...this.deliveries.entries()],
            demand: [...this.demand], elapsed: this.elapsed, fraction: this.fraction, nextRouteId: this.nextRouteId,
            policy: this.policy, stats: this.stats, recent: this.recent, nodeRevenue: this.nodeRevenue,
            expenseWindow: this.expenseWindow, expenseCommitted: this.expenseCommitted, lastDeliveries: this.lastDeliveries });
    }
    restore(data) {
        this.feedback.clear();
        // Input is validated by validateNetworkSave before it reaches the model.
        validatePlanetHubs(this.nodes);
        this.owned = new Set(data.owned); this.routes = copy(data.routes); this.stock = new Map(data.stock.map(item=>[`${item.factoryId}|${item.productId}`,{...item}]));
        this.deliveries = new Map(copy(data.deliveries)); this.demand = new Map(data.demand);
        for (const key of ['elapsed','fraction','nextRouteId','policy','stats','recent','nodeRevenue','expenseWindow','expenseCommitted','lastDeliveries']) this[key] = copy(data[key]);
        if(data.version===3){this.markets.restore(data.markets);this.assignments.restore(data.assignments);this.marketAccounts=copy(data.marketAccounts);this.factoryAccounts=copy(data.factoryAccounts);this.lastWallTime=data.lastWallTime;this.pendingOffline=data.pendingOffline;}
        else {
            // Existing infrastructure keeps its automatic exports when importing the first network milestone.
            for(const market of this.nodes.filter(n=>n.kind==='market'&&this.connected(n.id)))for(const department of Object.keys(cargoProfiles))this.assignSupplier({factoryId:HOME_FACTORY_ID,marketId:market.id,department,mode:'excess',priority:0});
            this.stats.operatingExpense??=0;this.stats.importExpense??=0;
            for(const recent of this.recent)recent.markets??={};
            for(const [id,net]of Object.entries(this.nodeRevenue))this.marketAccounts[id]={gross:net,net,freight:0,operating:0,imports:0,units:0};
        }
        this.revision++;
    }
}
