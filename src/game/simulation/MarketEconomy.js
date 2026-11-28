import { MARKET_RULES, marketProfiles, marketEvents } from '../data/markets.js';

// Stable keyed noise; no random calls during demand calculation or reload.
export function marketNoise(seed, ...parts) {
    let hash=seed>>>0;
    for(const char of parts.join('|')) { hash^=char.charCodeAt(0); hash=Math.imul(hash,16777619); }
    hash^=hash>>>16; hash=Math.imul(hash,2246822507); hash^=hash>>>13;
    return (hash>>>0)/4294967296;
}
const smooth=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;

export class MarketEconomy {
    constructor({seed=41827,clockOrigin=0,cycleSeconds=MARKET_RULES.cycleSeconds}={}) {
        this.seed=seed>>>0; this.clockOrigin=clockOrigin; this.cycleSeconds=cycleSeconds;
        this.reservations=new Map();this.curves=new Map();this.eventSchedules=new Map();this.usedTotals=new Map();
    }
    time(elapsed) { return this.clockOrigin+elapsed; }
    cycle(elapsed) { return Math.floor(this.time(elapsed)/this.cycleSeconds); }
    profile(market) { return marketProfiles[market.id]??{capacityPerSecond:4,importRate:.02,categories:{}}; }
    event(market,elapsed) {
        const now=this.time(elapsed),cycle=this.cycle(elapsed);
        const key=`${market.id}|${cycle}`;
        if(!this.eventSchedules.has(key)) {
            if(this.eventSchedules.size>1000)this.eventSchedules.clear();
            const definition=marketNoise(this.seed,market.demandKey??market.id,cycle,'event')>MARKET_RULES.eventChance?null:marketEvents[Math.floor(marketNoise(this.seed,market.demandKey??market.id,cycle,'event-kind')*marketEvents.length)];
            this.eventSchedules.set(key,definition);
        }
        const definition=this.eventSchedules.get(key);if(!definition)return null;
        const duration=Math.min(definition.duration,this.cycleSeconds*.45);
        const start=cycle*this.cycleSeconds+this.cycleSeconds*.15;
        if(now<start||now>=start+duration)return null;
        return{...definition,markets:[market.id],start,duration,endsAt:start+duration,
            strength:Math.min(1,(now-start)/Math.min(300,duration*.1),(start+duration-now)/Math.min(300,duration*.1))};
    }
    snapshot(market,category,elapsed) {
        const now=this.time(elapsed),cycle=this.cycle(elapsed),phase=(now/this.cycleSeconds)%1;
        const baseline=this.profile(market).categories[category]??1;
        const n=(c,key)=>marketNoise(this.seed,market.demandKey??market.id,category,c,key)*2-1;
        const slow=now/(this.cycleSeconds*4),slowCycle=Math.floor(slow);
        const curveKey=`${market.id}|${category}|${cycle}`;
        if(!this.curves.has(curveKey)){
            if(this.curves.size>2000)this.curves.clear();
            this.curves.set(curveKey,{trendA:n(slowCycle,'trend'),trendB:n(slowCycle+1,'trend'),a:n(cycle,'fluctuation'),b:n(cycle+1,'fluctuation')});
        }
        const curve=this.curves.get(curveKey);
        const trend=mix(curve.trendA,curve.trendB,smooth(slow%1))*MARKET_RULES.trendAmplitude;
        const fluctuation=mix(curve.a,curve.b,smooth(phase))*MARKET_RULES.fluctuationAmplitude;
        const event=this.event(market,elapsed),affected=event?.categories.includes(category);
        const multiplier=baseline*(1+trend+fluctuation)*(affected?mix(1,event.demand,event.strength):1);
        const priceModifier=market.prices*(1+(trend+fluctuation)*MARKET_RULES.priceResponse)*(affected?mix(1,event.price,event.strength):1);
        const forecastDelta=curve.b-curve.a;
        const forecast=forecastDelta>MARKET_RULES.forecastThreshold?'rising':forecastDelta < -MARKET_RULES.forecastThreshold?'easing':'steady';
        const reserved=this.reservations.get(`${market.id}|${category}`),used=reserved?.cycle===cycle?reserved.quantity:0;
        const categoryCapacity=market.demand*multiplier*this.cycleSeconds;
        const marketUsed=this.totalReserved(market.id,cycle);
        const purchasingCapacity=this.profile(market).capacityPerSecond*this.cycleSeconds;
        return {baseline,multiplier,priceModifier,rate:market.demand*multiplier,forecast,event:affected?event:null,
            used,categoryCapacity,purchasingCapacity,marketUsed,
            remaining:Math.max(0,Math.min(categoryCapacity-used,purchasingCapacity-marketUsed)),
            importRate:this.profile(market).importRate,nextCycleAt:(cycle+1)*this.cycleSeconds};
    }
    totalReserved(marketId,cycle) {
        let total=this.usedTotals.get(marketId);
        if(total?.cycle!==cycle){total={cycle,quantity:[...this.reservations].filter(([key,r])=>key.startsWith(`${marketId}|`)&&r.cycle===cycle).reduce((s,[,r])=>s+r.quantity,0)};this.usedTotals.set(marketId,total);}
        return total.quantity;
    }
    reserve(market,category,quantity,elapsed) {
        const key=`${market.id}|${category}`,cycle=this.cycle(elapsed),previous=this.reservations.get(key);
        this.totalReserved(market.id,cycle);this.usedTotals.get(market.id).quantity+=quantity;
        this.reservations.set(key,{cycle,quantity:(previous?.cycle===cycle?previous.quantity:0)+quantity});
    }
    capture() { return {seed:this.seed,clockOrigin:this.clockOrigin,cycleSeconds:this.cycleSeconds,reservations:[...this.reservations]}; }
    restore(data) { this.seed=data.seed;this.clockOrigin=data.clockOrigin;this.cycleSeconds=data.cycleSeconds;this.reservations=new Map(data.reservations);this.curves.clear();this.eventSchedules.clear();this.usedTotals.clear(); }
}
