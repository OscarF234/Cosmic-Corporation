import {createTutorialProgress,availableTutorials} from './tutorialProgress.js';
import { planets, planetById, departmentById, research, researchById, RULES } from './data.js';
import { unitValueAtLevel } from './progression.js';
import { ECONOMY, efficiencyRate, levelProduction, milestoneMultiplier, milestoneThresholds,industryInvestmentFactor } from './economyConfig.js';
import {MINUTE_PACING,referenceRevenue,expectedPacking} from './minutePacing.js';
import {planetLevelInvestment,planetFundingReference} from './planetPacing.js';
import { planetPreparations } from './campaign.js';
import { quests, questMet } from './quests.js';
import {shortTermGoal} from './shortGoals.js';
import { PACKAGING, packagingMax, packagingBenefits } from './packaging.js';
import { BOOSTS, BOOST_CONFIG, createBoostState, boostModifiers,deliveryRevenue } from './boosts.js';
import { economyMoney } from './economyFormat.js';
import {Crafting,createCraftingState} from './crafting.js';
import {CRAFTING} from './craftingConfig.js';
import {RetailNetwork,createRetailState} from './retail.js';
import {InterplanetaryNetwork,createLogisticsState} from './interplanetary.js';
import {LOGISTICS} from './interplanetaryConfig.js';

const clone = value => JSON.parse(JSON.stringify(value));
const canonicalKind = kind => ({ level: 'value', efficiency: 'speed', fleet: 'transport' }[kind] ?? kind);

export const freshPlanet = (config, owned = false) => ({
    owned, transport: ECONOMY.fleet.startingShips, engine: 1, packaging: 0,
    nextDispatch: ECONOMY.fleet.departureDelay, ships: [], legacyTransportBonus: 1,
    departments: Object.fromEntries(config.departments.map(id => [id, {
        owned, value: 1, speed: 1, mastery: 0, legacyMultiplier: 1, stock: []
    }]))
});

// The simulation owns the entire ship lifecycle. Rendering only reads cargo.
// All legs use integral seconds so live ticks and offline replay are identical.
export class CosmicSimulation {
    constructor({materialUpgrades=true}={}) {
        this.materialUpgrades=materialUpgrades;this.crafting=createCraftingState();this.workshop=new Crafting(this);this.retail=createRetailState();this.retailNetwork=new RetailNetwork(this);this.legacyFeatures=null;
        this.tutorial=createTutorialProgress();
        this.money = RULES.startingCash;
        this.elapsed = 0; this.fraction = 0; this.galaxy = 0; this.charters = 0;
        this.researched = []; this.discoveries = []; this.runDiscoveries = [];
        this.questClaims = []; this.researchPoints = 0; this.permanentIncome = 0;
        this.boosts=createBoostState();
        this.planets = Object.fromEntries(planets.map((p, i) => [p.id, freshPlanet(p, i === 0)]));
        this.nextCargoId = 1; this.costCache = new Map();
        this.productionUnits = new Map(); this.recent = []; this.events = [];
        this.stats = { produced: 0, shipped: 0, delivered: 0, earned: 0, runEarned: 0 };
        this.remember(planets[0].department, departmentById[planets[0].department].catalog[0].id);
        this.logistics=createLogisticsState();this.network=new InterplanetaryNetwork(this);this.network.addStarter();
    }
    get cargo() {
        return Object.values(this.planets).flatMap(p => p.ships.filter(ship => ship.state === 'outbound'));
    }
    emit(event) { this.events.push(event); if (this.events.length > 128) this.events.shift(); }
    drainEvents() { const result = this.events; this.events = []; return result; }
    remember(department, productId) {
        const key = `${department}:${productId}`, firstTime = !this.discoveries.includes(key);
        if (firstTime) this.discoveries.push(key);
        if (!this.runDiscoveries.includes(key)) this.runDiscoveries.push(key);
        return firstTime;
    }
    evaluateQuests() {
        for (const quest of quests) {
            if (this.questClaims.includes(quest.id) || !questMet(this, quest)) continue;
            this.questClaims.push(quest.id);
            this.researchPoints += quest.reward.research ?? 0;
            this.permanentIncome += quest.reward.permanentIncome ?? 0;
            const category=quest.id.startsWith('research:')?quest.id:quest.id.split(':').at(-1);
            const reward=BOOST_CONFIG.questRewards[category];
            if(reward&&!(category==='expansion'&&quest.planet===planets[0].id))this.grantBoosts(`quest:${quest.id}`,reward);
            if (Object.values(quest.reward).some(n => n > 0)) this.emit({kind: 'quest', id: quest.id, title: quest.title, reward: quest.reward});
        }
    }
    bonuses() {
        const result = { production: 1, value: (1 + this.charters * ECONOMY.prestige.incomePerCharter)
            * (1 + this.permanentIncome * ECONOMY.quests.permanentIncomePerReward), capacity: 1, speed: 1, cost: 1 };
        for (const id of this.researched) for (const [key, value] of Object.entries(researchById[id].effects)) result[key] *= value;
        return result;
    }
    boostBonuses(planetId) { return boostModifiers(this.boosts,planetId,this.elapsed); }
    grantBoosts(key,rewards) {
        if(this.boosts.claims.includes(key))return false;
        if(typeof key!=='string'||key.length>150||!Object.entries(rewards).every(([id,count])=>Object.hasOwn(BOOSTS,id)
            &&Number.isSafeInteger(count)&&count>=0&&Number.isSafeInteger((this.boosts.inventory[id]??0)+count)))return false;
        this.boosts.claims.push(key);
        for(const [id,count] of Object.entries(rewards))this.boosts.inventory[id]=(this.boosts.inventory[id]??0)+count;
        this.emit({kind:'boostReward',key,rewards});return true;
    }
    boostOffer(type,planetId=null) {
        const def=Object.hasOwn(BOOSTS,type)?BOOSTS[type]:null;
        if(!def)return {canBuy:false,reason:'Unknown boost'};
        const target=def.scope==='global'?null:planetId;
        const count=this.boosts.inventory[type]??0;
        const existing=this.boosts.active.find(b=>BOOSTS[b.type].family===def.family&&b.planetId===target&&b.endsAt>this.elapsed);
        const reason=def.scope==='planet'&&!this.planets[target]?.owned?'Choose an established planet'
            :!count?'Earn more through quests and milestones':existing&&existing.type!==type?'Another boost in this family is active'
            :!Number.isSafeInteger((existing?.endsAt??Math.ceil(this.elapsed+this.fraction))+def.duration)?'Duration cannot be extended further':'';
        return {...def,planetId:target,count,extending:existing?.type===type,canBuy:!reason,reason};
    }
    activateBoost(type,planetId=null) {
        const offer=this.boostOffer(type,planetId);
        if(!offer.canBuy)return false;
        this.boosts.inventory[type]--;
        const existing=this.boosts.active.find(b=>b.type===type&&b.planetId===offer.planetId&&b.endsAt>this.elapsed);
        if(existing)existing.endsAt+=offer.duration;
        else {this.expireBoosts();const startsAt=Math.ceil(this.elapsed+this.fraction);
            this.boosts.active.push({type,planetId:offer.planetId,startsAt,endsAt:startsAt+offer.duration});}
        this.emit({kind:'boost',type,planetId:offer.planetId});return true;
    }
    expireBoosts(skippedSeconds=0) {
        if(skippedSeconds>0)for(const active of this.boosts.active) {
            active.endsAt-=Math.floor(skippedSeconds);active.startsAt=Math.min(active.startsAt,this.elapsed);
        }
        this.boosts.active=this.boosts.active.filter(b=>b.endsAt>this.elapsed);
    }
    productMastery(planetId, department, level = this.planets[planetId].departments[department].value) {
        return milestoneThresholds(planetById[planetId].milestoneOffset).filter(m => level >= m.level).length;
    }
    product(planetId, department, level = this.planets[planetId].departments[department].value) {
        const d = departmentById[department], product = unitValueAtLevel(level, d.catalog), config = planetById[planetId];
        const milestone=milestoneMultiplier(level,config.milestoneOffset);
        const profitBoost=this.boostBonuses(planetId).profit;
        const saleBeforeDiscoveryProfit=product.price*config.factor*this.bonuses().value*milestone*profitBoost
            *(this.planets[planetId].departments[department].legacyMultiplier??1);
        return {...product,baseProductValue:product.price,saleBeforeDiscoveryProfit,milestoneMultiplier:milestone,
            price:saleBeforeDiscoveryProfit*product.discoveryProfitMultiplier,
            unboostedPrice:saleBeforeDiscoveryProfit*product.discoveryProfitMultiplier/profitBoost};
    }
    deliveryUnitValue(planetId,product) {
        return deliveryRevenue(product.price,product.unboostedPrice,this.boostBonuses(planetId).delivery);
    }
    discoveryReward(planetId,department,toLevel,fromLevel=this.planets[planetId].departments[department].value) {
        const catalog=departmentById[department].catalog;
        toLevel??=catalog.find(product=>product.unlockLevel>fromLevel)?.unlockLevel;
        if(toLevel===undefined)return null;
        const before=this.product(planetId,department,fromLevel),after=this.product(planetId,department,toLevel);
        // Hold throughput and permanent bonuses constant. This comparison is
        // explicitly an estimate, never a substitute for delivered receipts.
        const unitsPerSecond=Math.min(this.rate(planetId,department,undefined,fromLevel),
            this.transport(planetId,undefined,undefined,fromLevel).throughput);
        const crossed=catalog.filter(product=>product.unlockLevel>Math.min(fromLevel,toLevel)&&product.unlockLevel<=Math.max(fromLevel,toLevel));
        const profitGain=crossed.reduce((gain,product)=>gain*product.profitMultiplier,1);
        return {fromLevel,toLevel,before,after,
            profitGain:toLevel>=fromLevel?profitGain:1/profitGain,
            milestoneGain:after.milestoneMultiplier/before.milestoneMultiplier,
            totalSaleGain:after.price/before.price,unitsPerSecond,
            beforeRevenue:unitsPerSecond*this.deliveryUnitValue(planetId,before),afterRevenue:unitsPerSecond*this.deliveryUnitValue(planetId,after)};
    }
    rate(planetId, department, efficiency = this.planets[planetId].departments[department].speed, level = this.planets[planetId].departments[department].value, packaging=this.planets[planetId].packaging??0,includeDemandBonus=true) {
        return efficiencyRate(efficiency) * levelProduction(level) * this.bonuses().production * packagingBenefits(packaging).production*this.boostBonuses(planetId).production*(includeDemandBonus?(this.network?.bonus(planetId,'production')??1):1);
    }
    transport(planetId, fleet = this.planets[planetId].transport, _retiredEngine, productLevel, packaging = this.planets[planetId].packaging ?? 0) {
        const base=this.baseTransport(planetId,fleet,_retiredEngine,productLevel,packaging);
        return this.network ? this.network.transportSummary(planetId,base,Math.max(0,fleet-this.planets[planetId].transport)) : base;
    }
    baseTransport(planetId, fleet = this.planets[planetId].transport, _retiredEngine, productLevel, packaging = this.planets[planetId].packaging ?? 0) {
        const p = this.planets[planetId], config = planetById[planetId], id = config.department;
        const level = productLevel ?? p.departments[id].value;
        const tier = departmentById[id].catalog.findLastIndex(product => product.unlockLevel <= level);
        const bonus = this.bonuses();
        const logistics=packagingBenefits(packaging);
        const boosts=this.boostBonuses(planetId);
        const seconds = Math.max(ECONOMY.fleet.minimumLegSeconds, Math.ceil(config.routeDistance / ECONOMY.fleet.distancePerSecond / bonus.speed / logistics.speed / boosts.speed));
        const capacity = ECONOMY.fleet.capacity * (1 + tier * ECONOMY.fleet.capacityPerProduct) * bonus.capacity * (p.legacyTransportBonus ?? 1) * logistics.capacity*boosts.capacity;
        return { capacity, seconds, returnSeconds: seconds, ships: fleet,
            interval: 2 * seconds + ECONOMY.fleet.loadingSeconds,
            throughput: fleet * capacity / (2 * seconds + ECONOMY.fleet.loadingSeconds) };
    }
    projected(planetId, upgrade = null) {
        const p = this.planets[planetId], config = planetById[planetId];
        if (!p.owned) return 0;
        const id = config.department, kind = canonicalKind(upgrade?.kind), d = p.departments[id];
        const level = kind === 'value' ? upgrade.level : d.value;
        const rate = this.rate(planetId, id, kind === 'speed' ? upgrade.level : d.speed, level);
        const route = this.transport(planetId, kind === 'transport' ? upgrade.level : p.transport, undefined, level);
        const questIncome = upgrade ? quests.filter(q => q.reward.permanentIncome && !this.questClaims.includes(q.id)
            && questMet(this,q,{planetId,kind,level:upgrade.level}))
            .reduce((n,q) => n+q.reward.permanentIncome,0) : 0;
        const rewardRatio = (1+(this.permanentIncome+questIncome)*ECONOMY.quests.permanentIncomePerReward)
            / (1+this.permanentIncome*ECONOMY.quests.permanentIncomePerReward);
        return Math.min(rate, route.throughput) * this.workshop.saleValue(planetId,level) * rewardRatio;
    }
    report(planetId) {
        const p = this.planets[planetId], stock = Object.values(p.departments).flatMap(d => d.stock),ships=p.ships.filter(s=>s.mode!=='supply');
        return { waiting: stock.reduce((n, s) => n + s.quantity, 0), waitingValue: stock.reduce((n, s) => n + s.value, 0),
            inTransit: ships.reduce((n, s) => n + s.quantity, 0),
            inTransitValue:ships.filter(s=>s.state==='outbound').reduce((n,s)=>n+s.value,0),
            deliveredRate: this.recent.reduce((n, r) => n + (r.planets[planetId] ?? 0), 0) / Math.max(1, this.recent.length),
            projected: this.projected(planetId), transport: this.transport(planetId),
            outbound: ships.filter(s => s.state === 'outbound').length,
            returning: ships.filter(s => s.state === 'returning').length };
    }
    deliveredRate() { return this.recent.reduce((n, r) => n + r.earned, 0) / Math.max(1, this.recent.length); }
    canAccess(planetId) { return !!planetById[planetId]; }
    planetCost(planetId) {
        const config=planetById[planetId];if(!config)return Infinity;
        if(!config.order)return 0;
        const previous=planets[config.order-1];
        const gate=planetPreparations[planetId]?.find(r=>r.planet===previous.id)?.level??ECONOMY.expansion.previousLevel;
        const investment=referenceRevenue(gate,previous.milestoneOffset,expectedPacking(gate))*previous.factor*MINUTE_PACING.expansionSeconds;
        return Math.ceil(Math.max(config.cost,investment));
    }
    preparationNeeds(requirements = []) {
        return requirements.flatMap(r => {
            const p = this.planets[r.planet];
            if (!p.owned) return [{...r, kind: 'planet', label: `Establish ${planetById[r.planet].name}`}];
            if (r.fleet) return (this.network?this.network.assigned(r.planet).length:p.transport) >= r.fleet ? [] : [{...r, kind: this.network?'fleet':'transport', label: `${planetById[r.planet].name}: ${r.fleet} ships`}];
            const product=departmentById[r.department].catalog.find(entry=>entry.id===r.product);
            const label=r.return?`Return to ${planetById[r.planet].name}: ${product.name} (Lv ${r.level})`
                :`${planetById[r.planet].name} / ${departmentById[r.department].name} Lv ${r.level}`;
            return p.departments[r.department].value >= r.level ? [] : [{...r, kind: 'value', label}];
        });
    }
    planetOffer(planetId) {
        const p = this.planets[planetId], config = planetById[planetId];
        if (!p || !config) return {canBuy:false, available:false, needs:[], requirement:'Unknown planet', cost:Infinity};
        const needs = p.owned ? [] : this.preparationNeeds(planetPreparations[planetId]);
        const requirement = !this.canAccess(planetId) ? 'Research CURVATURE PROPULSION' : needs[0]?.label ?? '';
        const cost=this.planetCost(planetId);
        return {cost, needs, requirement, available: !requirement, canBuy: !p.owned && !requirement && this.money >= cost};
    }
    buyPlanet(planetId) {
        if (!this.planetOffer(planetId).canBuy) return false;
        this.money -= this.planetCost(planetId);
        const config = planetById[planetId];
        this.planets[planetId] = freshPlanet(config, true);
        this.planets[planetId].nextDispatch = this.elapsed + ECONOMY.fleet.departureDelay;
        this.ensureShips(planetId);
        const product = this.product(planetId, config.department);
        const firstTime = this.remember(config.department, product.id);
        this.emit({kind: 'planet', planetId, firstTime});
        this.evaluateQuests();
        return true;
    }
    departmentCost() { return 0; }
    departmentOffer(planetId, department) {
        return {cost: 0, needs: [], available: !!this.planets[planetId]?.owned, canBuy: false,
            requirement: this.planets[planetId]?.departments[department] ? 'Included with this planet' : 'Industry belongs to another planet'};
    }
    buyDepartment() { return false; }
    departmentVisible(planetId, department) { return planetById[planetId]?.department === department; }
    logisticsVisible(planetId) { return this.planets[planetId]?.owned === true; }
    researchVisible() { return this.researched.length > 0 || this.planets[planets[0].id].departments[planets[0].department].value >= 25; }
    breakthroughOffer(planetId, department) {
        const level = this.planets[planetId].departments[department].value;
        const next = milestoneThresholds(planetById[planetId].milestoneOffset).find(m => m.level > level);
        return next ? {tier: this.productMastery(planetId, department), name: `Level ${next.level} milestone`,
            product: {...this.product(planetId, department, next.level), unlockLevel: next.level}, cost:0, canBuy:false,
            automatic:true, max:false, multiplier:next.revenue, requirement:`Reach Product Level ${next.level}`} : {max:true, canBuy:false};
    }
    buyBreakthrough() { return false; }
    packagingOffer(planetId) {
        const p=this.planets[planetId],config=planetById[planetId];
        if(!p?.owned)return {level:0,count:0,cost:0,max:false,canBuy:false};
        const id=config.department,d=p.departments[id],level=p.packaging??0,max=level>=packagingMax;
        const nextLevel=max?level:level+1;
        const efficiency=Math.max(d.speed,PACKAGING.efficiencyTargets[nextLevel]);
        const fleet=this.network?p.transport:Math.max(p.transport,PACKAGING.fleetTargets[nextLevel]);
        let cost=max?0:Math.ceil(PACKAGING.baseCost*PACKAGING.costGrowth**level*config.factor);
        // Charge only the efficiency and ships actually added by this milestone.
        if(!max) {
            const investmentKey=`packaging:${planetId}:${level}`;
            let investment=this.costCache.get(investmentKey);
            if(investment===undefined) {
                const anchorLevel=config.order?Math.max(150,PACKAGING.investmentLevels[level]):PACKAGING.investmentLevels[level];
                investment=Math.ceil(Math.max(referenceRevenue(anchorLevel,config.milestoneOffset,level)*config.factor,
                    config.order?planetFundingReference(config.order,anchorLevel):0)*MINUTE_PACING.packingSeconds);
                this.costCache.set(investmentKey,investment);
            }
            cost=Math.max(cost,investment);
            for(let n=d.speed;n<efficiency;n++)cost+=this.upgradeCost(planetId,id,'speed',n);
            for(let n=p.transport;n<fleet;n++)cost+=this.upgradeCost(planetId,id,'transport',n);
            if(ECONOMY.earlyGame.planets.includes(planetId))cost=Math.ceil(cost*(ECONOMY.earlyGame.packagingCostFactors[level]??1));
        }
        const before={...this.transport(planetId),rate:this.rate(planetId,id),efficiency:d.speed};
        const after={...this.transport(planetId,fleet,undefined,undefined,nextLevel),rate:this.rate(planetId,id,efficiency,d.value,nextLevel),efficiency};
        const value=this.deliveryUnitValue(planetId,this.product(planetId,id));
        return {level,nextLevel,count:max?0:1,max,cost,canBuy:!max&&this.money>=cost,before,after,
            projectedBefore:Math.min(before.rate,before.throughput)*value,projectedAfter:Math.min(after.rate,after.throughput)*value};
    }
    buyPackaging(planetId) {
        const offer=this.packagingOffer(planetId);
        if(!offer.canBuy)return false;
        const p=this.planets[planetId],department=planetById[planetId].department;
        this.money-=offer.cost;p.packaging=offer.nextLevel;
        p.departments[department].speed=offer.after.efficiency;if(!this.network)p.transport=offer.after.ships;
        this.ensureShips(planetId);
        this.emit({kind:'upgrade',planetId,department,upgrade:'packaging',count:1});
        this.evaluateQuests();return true;
    }
    upgradeCost(planetId, department, kind, level) {
        kind = canonicalKind(kind);
        const config = planetById[planetId];
        if (kind === 'value') {
            const costBonus = this.bonuses().cost;
            const cacheKey = `${planetId}:${department}:${level}:${costBonus}`;
            if (this.costCache.has(cacheKey)) return this.costCache.get(cacheKey);
            // Discovery/milestone rewards change earnings, never reset prices.
            // The exponential curve compounds continuously across every level.
            const ordinaryCost=planetLevelInvestment(config.order,level);
            const cost = Math.ceil(Math.max(ECONOMY.level.costFloor, ordinaryCost
                * industryInvestmentFactor(config.order) * ECONOMY.level.costScale
                * costBonus));
            this.costCache.set(cacheKey, cost);
            return cost;
        }
        if (kind === 'speed') return Math.ceil(ECONOMY.efficiency.cost * ECONOMY.efficiency.costGrowth ** (level - 1) * config.factor);
        if (kind === 'transport') return Math.ceil(ECONOMY.fleet.cost * ECONOMY.fleet.costGrowth ** (level - 1) * config.factor);
        return Infinity;
    }
    quote(planetId, department, kind, amount = 1) {
        kind = canonicalKind(kind);
        if(kind==='packaging')return this.packagingOffer(planetId);
        const p = this.planets[planetId], d = p?.departments[department], shared = kind === 'transport';
        if (!p?.owned || !['value','speed','transport'].includes(kind) || !shared && !d?.owned)
            return {count:0, cost:0, level:0, max:true, canBuy:false};
        const level = shared ? p.transport : d[kind];
        const max = kind === 'value' ? ECONOMY.maxProductLevel : kind === 'speed' ? RULES.maxSpeed : RULES.maxTransport;
        const limit = amount === 'max' ? max - level : Math.min(max - level, [1,10,100].includes(amount) ? amount : 1);
        let cost = 0, count = 0;const totals={};
        while (count < limit) {
            const next = this.upgradeCost(planetId, department, kind, level + count);
            const materials=kind==='value'?this.workshop.upgradeMaterials(planetId,department,level+count+1):[];
            if(amount==='max'&&(cost+next>this.money||this.workshop.describe(materials.map(i=>({...i,quantity:i.quantity+(totals[i.id]??0)}))).some(i=>i.missing||!i.accessible)))break;
            cost += next;count++;for(const i of materials)totals[i.id]=(totals[i.id]??0)+i.quantity;
        }
        const materials=Object.entries(totals).map(([id,quantity])=>({id,quantity})),requirements=this.workshop.describe(materials);
        const missing=requirements.filter(i=>i.missing>0||!i.accessible),materialBlocked=missing.length>0||!this.workshop.canConsume(materials);
        return {level,count,cost,nextLevel:level+count,max:level>=max,materials,requirements,missing,materialBlocked,
            reason:materials.length&&!this.crafting.unlocked?`Unlock inventory at ${planetById[CRAFTING.planet].name} Level ${CRAFTING.unlockLevel}`:missing.map(i=>!i.accessible?`Unlock ${i.name}`:`Need ${i.missing.toLocaleString()} ${i.name}`).join(', ')||(materialBlocked?'Inventory quantity exceeds reliable spending precision.':''),
            canBuy:count>0&&cost<=this.money&&!materialBlocked};
    }

    buyUpgrade(planetId, department, kind, amount = 1) {
        kind = canonicalKind(kind);
        if(kind==='packaging')return this.buyPackaging(planetId);
        const q = this.quote(planetId, department, kind, amount);
        if (!q.canBuy) return false;
        if(kind==='transport'&&this.network&&(this.logistics.ships.length+q.count>LOGISTICS.maxShips||this.network.compatibility({type:'courier',equipment:[]},planetId,'earth','export',null)))return false;
        const previous = kind === 'value' ? this.product(planetId, department) : null;
        const discoveryReward=kind==='value'?this.discoveryReward(planetId,department,q.nextLevel,q.level):null;
        const oldMastery = kind === 'value' ? this.productMastery(planetId, department) : 0;
        if(!this.workshop.consume(q.materials??[]))return false;
        this.money -= q.cost;
        if (kind === 'transport') { this.planets[planetId].transport += q.count; if(this.network)for(let n=0;n<q.count;n++){const id=this.nextCargoId++;this.logistics.ships.push({id,planetId,source:planetId,destination:'earth',mode:'export',materialId:null,type:'courier',level:1,equipment:[],availableAt:0,state:'loading',departedAt:this.elapsed,arrivesAt:this.elapsed,readyAt:this.elapsed+1,quantity:0,value:0,items:[]});} this.ensureShips(planetId); }
        else this.planets[planetId].departments[department][kind] += q.count;
        this.emit({kind:'upgrade', planetId, department, upgrade:kind, count:q.count});
        if (kind === 'value') {
            const d = this.planets[planetId].departments[department];
            d.mastery = this.productMastery(planetId, department);
            for(const milestone of milestoneThresholds(planetById[planetId].milestoneOffset))if(q.level<milestone.level&&q.nextLevel>=milestone.level)
                this.grantBoosts(`milestone:${planetId}:${milestone.level}`,BOOST_CONFIG.milestoneReward);
            if (d.mastery > oldMastery) this.emit({kind:'breakthrough', planetId, department, name:`Product Level ${q.nextLevel}`,
                multiplier:milestoneMultiplier(q.nextLevel,planetById[planetId].milestoneOffset)/milestoneMultiplier(q.level,planetById[planetId].milestoneOffset), automatic:true});
            const newProducts = [];
            for (const entry of departmentById[department].catalog) if (entry.unlockLevel <= q.nextLevel && entry.unlockLevel > q.level)
                newProducts.push({id:entry.id,profitMultiplier:entry.profitMultiplier,firstTime:this.remember(department, entry.id)});
            const product = this.product(planetId, department);
            if (previous.id !== product.id) {
                this.workshop.reset(planetId);
                this.emit({kind:'product', planetId, department, product, previous,
                    firstTime:newProducts.at(-1)?.firstTime ?? false,newProducts,discoveryReward,rate:this.rate(planetId,department)});
            }
        }
        this.workshop.unlock();
        this.evaluateQuests();
        return true;
    }
    upgradeOffer(planetId, department, kind, amount = 1) {
        kind = canonicalKind(kind);
        if(kind==='packaging')return this.packagingOffer(planetId);
        const q = this.quote(planetId, department, kind, amount), next = q.nextLevel ?? q.level;
        if (!['value','speed','transport'].includes(kind)) return q;
        return {...q, projectedBefore:this.projected(planetId), projectedAfter:this.projected(planetId,{department,kind,level:next}),
            before:kind==='transport'?this.transport(planetId):kind==='value'?this.product(planetId,department).price:this.rate(planetId,department),
            after:kind==='transport'?this.transport(planetId,next):kind==='value'?this.product(planetId,department,next).price:this.rate(planetId,department,next)};
    }
    researchOffer(id) {
        const r = researchById[id];
        if (!r) return {canBuy:false};
        const done = this.researched.includes(id), missing = research.slice(0,research.findIndex(t=>t.id===id)).find(t=>!this.researched.includes(t.id));
        const owned = Object.values(this.planets).filter(p=>p.owned).length;
        const requirement = done?'':missing?`Complete earlier research: ${missing.name}`:this.galaxy<(r.galaxy??0)?'Requires the next galaxy':owned<(r.planets??0)?`Establish ${r.planets} worlds`:'';
        const points = Math.min(this.researchPoints,Math.floor(r.cost*ECONOMY.quests.researchDiscountCap/ECONOMY.quests.researchPointValue));
        const cost = r.cost - points*ECONOMY.quests.researchPointValue;
        return {...r, cost, baseCost:r.cost, points, done, requirement, available:false, canBuy:false};
    }
    buyResearch(id) {
        const offer = this.researchOffer(id);
        if (!offer.canBuy) return false;
        this.money -= offer.cost; this.researchPoints -= offer.points; this.researched.push(id);
        this.emit({kind:id==='curvature'?'milestone':'research',research:id});
        this.evaluateQuests();
        return true;
    }
    prestigeOffer() {
        const p=ECONOMY.prestige, owned=Object.values(this.planets).filter(world=>world.owned).length;
        const ready=false; // Prestige is paused; saved charters and bonuses are retained.
        const reward=Math.min(p.maxReward,Math.max(1,Math.floor((this.stats.runEarned/p.rewardUnit)**p.rewardPower)));
        return {ready,reward,bonus:1+(this.charters+reward)*p.incomePerCharter,
            requirement:`Interstellar Commerce + ${p.minimumWorlds} worlds + ${economyMoney(p.minimumEarned)} delivered this galaxy`};
    }
    prestige() {
        const offer=this.prestigeOffer();
        if (!offer.ready) return false;
        this.charters+=offer.reward;this.galaxy++;this.money=RULES.startingCash;
        this.recent=[];this.events=[];this.productionUnits.clear();this.runDiscoveries=[];
        this.planets=Object.fromEntries(planets.map((p,i)=>[p.id,freshPlanet(p,i===0)]));
        this.planets[planets[0].id].nextDispatch=this.elapsed+ECONOMY.fleet.departureDelay;
        this.logistics=createLogisticsState();this.network=new InterplanetaryNetwork(this);this.network.addStarter();
        this.stats.runEarned=0;
        const {profiles,researched,legacyRecipes}=this.crafting;this.crafting={...createCraftingState(),profiles,researched,legacyRecipes};
        this.boosts.active=[];
        this.grantBoosts(`prestige:${this.galaxy}`,BOOST_CONFIG.prestigeReward);
        this.remember(planets[0].department,departmentById[planets[0].department].catalog[0].id);
        this.emit({kind:'prestige',reward:offer.reward});this.evaluateQuests();return true;
    }
    ensureShips(planetId) {
        const p=this.planets[planetId];
        if(this.network){this.network.syncPlanetViews();return;}
        if (!p.owned) return;
        while (p.ships.filter(s=>!s.retire).length<p.transport) p.ships.push({id:this.nextCargoId++,planetId,state:'loading',
            departedAt:this.elapsed,arrivesAt:this.elapsed,readyAt:Math.max(this.elapsed,p.nextDispatch),quantity:0,value:0,items:[]});
    }
    advance(seconds,{emitEvents=true}={}) {
        if (!Number.isFinite(seconds)||seconds<=0) return;
        this.fraction+=seconds;
        if(this.fraction+1e-9<1)return;
        while(this.fraction+1e-9>=1) {
            this.expireBoosts();
            const boundaries=this.boosts.active.flatMap(b=>[b.startsAt,b.endsAt]).filter(time=>time>this.elapsed);
            const count=Math.min(Math.floor(this.fraction+1e-9),boundaries.length?Math.min(...boundaries)-this.elapsed:Infinity);
            const plan=this.productionPlan();
            const claims=this.questClaims.length;
            for(let n=0;n<count;n++){
                this.tick(plan,emitEvents);this.fraction-=1;
                // A queued route can complete a rewarded fleet milestone during
                // catch-up. Refresh prices for the remaining seconds just as
                // live play does, rather than delaying that income bonus.
                if(this.questClaims.length!==claims)break;
            }
        }
        this.expireBoosts();
        this.fraction=Math.max(0,this.fraction);
    }
    productionPlan() {
        if(this.network)this.network.syncPlanetViews();
        return planets.filter(config=>this.planets[config.id].owned).map(config=>{
            if(!this.network)this.ensureShips(config.id);
            const planet=this.planets[config.id];
            return {config,planet,baseTransport:this.baseTransport(config.id),transport:this.transport(config.id),outputs:Object.entries(planet.departments).filter(([,d])=>d.owned)
                .flatMap(([id,d])=>this.workshop.outputs(config.id,{id,d,product:this.product(config.id,id),quantity:this.rate(config.id,id,undefined,undefined,undefined,false)}))};
        });
    }
    tick(plan=this.productionPlan(),emitEvents=true) {
        this.elapsed++;
        const activity={earned:0,planets:{}};
        for(const {config,planet,transport,outputs} of plan) {
            for(const output of outputs) {
                const {id,d,product}=output;
                const quantity=output.quantity*(this.network?.bonus(config.id,'production')??1);
                let lot=d.stock.find(s=>s.productId===product.id);
                if(!lot){lot={productId:product.id,quantity:0,value:0,unboostedValue:0};d.stock.push(lot);}
                lot.unboostedValue??=lot.value;
                lot.quantity+=quantity;lot.value+=quantity*product.price;lot.unboostedValue+=quantity*product.unboostedPrice;this.stats.produced+=quantity;
                const key=`${config.id}:${id}`;this.productionUnits.set(key,(this.productionUnits.get(key)??0)+quantity);
            }
            if(this.network)continue;
            let hasGoods=outputs.some(({d})=>d.stock.some(lot=>lot.quantity>1e-9));
            for(const ship of planet.ships) {
                if(ship.state==='outbound'&&ship.arrivesAt<=this.elapsed) {
                    // Delivery boosts are evaluated at arrival, including exact
                    // expiry boundaries. Manufactured profit stays in the lot.
                    const revenue=this.workshop.receive(ship,config.id);
                    this.money+=revenue;this.stats.earned+=revenue;this.stats.runEarned+=revenue;this.stats.delivered+=ship.quantity;
                    activity.earned+=revenue;activity.planets[config.id]=(activity.planets[config.id]??0)+revenue;
                    if(emitEvents)this.emit({kind:'delivery',planetId:config.id,value:revenue,quantity:ship.quantity});
                    ship.items=[];ship.quantity=0;ship.value=0;ship.state='returning';
                    ship.departedAt=this.elapsed;ship.arrivesAt=this.elapsed+transport.returnSeconds;
                } else if(ship.state==='returning'&&ship.arrivesAt<=this.elapsed) {
                    ship.state='loading';ship.readyAt=this.elapsed+ECONOMY.fleet.loadingSeconds;
                }
                if(hasGoods&&ship.state==='loading'&&!ship.retire&&ship.readyAt<=this.elapsed) {
                    this.dispatch(config.id,transport,ship);
                    hasGoods=outputs.some(({d})=>d.stock.some(lot=>lot.quantity>1e-9));
                }
            }
            planet.ships=planet.ships.filter(s=>!s.retire||s.state!=='loading');
        }
        this.network?.tick(activity,emitEvents,new Map(plan.map(entry=>[entry.config.id,entry.baseTransport])));
        this.recent.push(activity);if(this.recent.length>60)this.recent.shift();
        if(this.retail.priority==='retail')this.retailNetwork.tick(activity);
        this.workshop.tick();
        if(this.retail.priority!=='retail')this.retailNetwork.tick(activity);
    }
    dispatch(planetId,transport=this.transport(planetId),ship,emitEvents=true) {
        const p=this.planets[planetId];
        ship??=p.ships.find(s=>s.state==='loading'&&!s.retire&&s.readyAt<=this.elapsed);
        if(!ship||ship.state!=='loading'||ship.readyAt>this.elapsed||ship.retire)return false;
        const items=[];let remaining=transport.capacity;
        const lots=Object.entries(p.departments).flatMap(([department,d])=>d.stock.map(lot=>({department,lot})));
        const load=({department,lot},quota)=>{
            const quantity=Math.min(lot.quantity,remaining,quota);if(quantity<=1e-9)return;
            const value=lot.value*quantity/lot.quantity,basis=lot.unboostedValue??lot.value,unboostedValue=basis*quantity/lot.quantity;
            items.push({department,productId:lot.productId,quantity,value,unboostedValue});
            lot.unboostedValue=Math.max(0,basis-unboostedValue);lot.quantity=Math.max(0,lot.quantity-quantity);lot.value=Math.max(0,lot.value-value);remaining-=quantity;
        };
        if(this.crafting.allocations[planetId]){
            const shares=this.workshop.allocation(planetId);
            for(const entry of lots)load(entry,transport.capacity*(shares[`product:${entry.department}:${entry.lot.productId}`]??0)/100);
        }
        for(const entry of lots)load(entry,remaining);
        for(const d of Object.values(p.departments))d.stock=d.stock.filter(s=>s.quantity>1e-9);
        if(!items.length)return false;
        ship.items=items;ship.quantity=items.reduce((n,i)=>n+i.quantity,0);ship.value=items.reduce((n,i)=>n+i.value,0);
        ship.state='outbound';ship.departedAt=this.elapsed;ship.arrivesAt=this.elapsed+transport.seconds;
        this.stats.shipped+=ship.quantity;
        if(emitEvents)this.emit({kind:'departure',planetId,quantity:ship.quantity});return true;
    }
    capture() {
        return clone({version:1,progressionVersion:4,worldLayoutVersion:3,money:this.money,elapsed:this.elapsed,fraction:this.fraction,
            galaxy:this.galaxy,charters:this.charters,researched:this.researched,discoveries:this.discoveries,runDiscoveries:this.runDiscoveries,
            questClaims:this.questClaims,researchPoints:this.researchPoints,permanentIncome:this.permanentIncome,boosts:this.boosts,
            tutorial:this.tutorial,crafting:this.crafting,retail:this.retail,logistics:this.logistics,legacyFeatures:this.legacyFeatures,planets:this.planets,nextCargoId:this.nextCargoId,recent:this.recent,stats:this.stats});
    }
    restore(data) {
        for(const key of Object.keys(this.capture()))if(!['version','progressionVersion','worldLayoutVersion','boosts','crafting','retail','logistics','tutorial','legacyFeatures'].includes(key))this[key]=clone(data[key]);
        this.retail=data.retail?clone(data.retail):createRetailState();this.retailNetwork.invalidate();
        this.crafting=data.crafting?clone(data.crafting):createCraftingState();this.legacyFeatures=data.legacyFeatures?clone(data.legacyFeatures):null;this.workshop.migrateResearch();this.workshop.unlock(false);
        this.boosts=data.boosts?clone(data.boosts):createBoostState();
        if(!data.boosts) {
            for(const id of this.questClaims)this.boosts.claims.push(`quest:${id}`);
            for(const p of planets)for(const m of milestoneThresholds(p.milestoneOffset))if(this.planets[p.id].departments[p.department].value>=m.level)
                this.boosts.claims.push(`milestone:${p.id}:${m.level}`);
        }
        this.logistics=data.logistics?clone(data.logistics):null;this.network??=new InterplanetaryNetwork(this);this.network.migrate();
        this.tutorial=data.tutorial?clone(data.tutorial):createTutorialProgress(availableTutorials(this).map(t=>t.id));
        this.events=[];this.productionUnits.clear();this.costCache.clear();
    }
    frontierGoal(id) {
        if(!this.canAccess(id)) {
            const tech=research.slice(0,research.findIndex(r=>r.id==='curvature')+1).find(r=>!this.researched.includes(r.id))??researchById.curvature;
            return {planetId:planets[0].id,kind:'research',research:tech.id,text:`Prepare interstellar freight: ${tech.name}`};
        }
        const offer=this.planetOffer(id),need=offer.needs[0];
        if(need)return {planetId:need.planet,department:need.department,targetLevel:need.level??need.fleet,kind:need.kind,text:`Prepare ${planetById[id].name}: ${need.label}`};
        return {planetId:id,kind:'planet',text:`Establish ${planetById[id].name} / ${economyMoney(offer.cost)}`};
    }
    nextGoal() {
        return shortTermGoal(this,this.expansionGoal());
    }
    expansionGoal() {
        const first=planets[0],d=this.planets[first.id].departments[first.department];
        const target=(world,level,text)=>({planetId:world.id,department:world.department,targetLevel:level,kind:'value',text});
        if(d.value<25)return target(first,25,`${first.name} / ${first.title}: discover ${this.product(first.id,first.department,25).name} at Lv 25`);
        const world=planets.find(p=>!this.planets[p.id].owned);
        if(world) {
            if(this.planetOffer(world.id).needs.some(need=>need.return))return this.frontierGoal(world.id);
            const previous=planets[world.order-1];
            if(this.planets[previous.id].owned&&this.planets[previous.id].departments[previous.department].value>=100&&(this.network?this.network.assigned(previous.id).length:this.planets[previous.id].transport)<2)
                return {planetId:previous.id,kind:'fleet',targetLevel:2,text:`Fleet: assign two export ships to ${previous.name}`};
            return this.frontierGoal(world.id);
        }
        const workshopTech=this.workshop.researchOffers().find(t=>t.available);
        if(workshopTech)return {planetId:first.id,kind:'research',research:workshopTech.id,text:`Crafting research: ${workshopTech.name}`};
        const comeback=planets.map(p=>({p,offer:this.breakthroughOffer(p.id,p.department)})).filter(row=>!row.offer.max)
            .sort((a,b)=>(a.offer.product.unlockLevel-this.planets[a.p.id].departments[a.p.department].value)-(b.offer.product.unlockLevel-this.planets[b.p.id].departments[b.p.department].value))[0];
        return comeback?target(comeback.p,comeback.offer.product.unlockLevel,`${comeback.p.name}: ${comeback.offer.name}`):{planetId:first.id,text:'Grow your interstellar corporation'};
    }
    progress(planetId,department) {
        const level=this.planets[planetId].departments[department].value,catalog=departmentById[department].catalog,current=this.product(planetId,department);
        const next=catalog[catalog.findIndex(p=>p.id===current.id)+1]??null;
        return {current,next,fraction:next?Math.max(0,Math.min(1,(level-current.unlockLevel)/(next.unlockLevel-current.unlockLevel))):1};
    }
}
