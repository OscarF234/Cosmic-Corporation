import {validateTutorialProgress} from './tutorialProgress.js';
import {validateLogistics} from './interplanetarySave.js';
import { planets, legacyPlanets, homePlanetByDepartment, departmentById, researchById, RULES } from './data.js';
import { ECONOMY, milestoneMultiplier, milestoneThresholds } from './economyConfig.js';
import { breakthroughValue } from './progression.js';
import { freshPlanet } from './simulation.js';
import { quests } from './quests.js';
import { packagingMax } from './packaging.js';
import {validateBoostState} from './boosts.js';
import {validateCrafting} from './craftingSave.js';
import {validateRetail} from './retailSave.js';

const check = condition => { if (!condition) throw new Error('This save contains invalid corporation data.'); };
const finite = (value, max = ECONOMY.numeric.maximumStoredAmount) => Number.isFinite(value) && value >= 0 && value <= max;
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const atMost = (a, b) => a <= b + Math.max(1e-5, Math.abs(b) * 1e-10);
const sameTotal = (a, b) => Math.abs(a-b) <= Math.max(1e-7, Math.abs(b)*1e-10);
const clone = data => JSON.parse(JSON.stringify(data));

export function validateIndustrySave(input) {
    check(input?.version === 1 && input.game === 'cosmic-corporation' && finite(input.savedAt, 1e13));
    const s = input.state;
    check(s?.version === 1 && s.progressionVersion === 4 && s.worldLayoutVersion === 3);
    check(finite(s.money) && integer(s.elapsed,0,1e12) && finite(s.fraction,1) && s.fraction < 1);
    check(integer(s.galaxy,0,1e5) && integer(s.charters,0,1e9) && integer(s.nextCargoId,1,1e12));
    check(Array.isArray(s.researched) && new Set(s.researched).size === s.researched.length && s.researched.every(id => researchById[id]));
    check(s.researched.every(id => researchById[id].requires.every(parent => s.researched.includes(parent)) && s.galaxy >= (researchById[id].galaxy ?? 0)));
    const validRecord = key => {
        if (typeof key !== 'string') return false;
        const [department,id,...extra] = key.split(':');
        return extra.length === 0 && departmentById[department]?.catalog.some(p => p.id === id);
    };
    for (const records of [s.discoveries,s.runDiscoveries]) check(Array.isArray(records) && records.length <= planets.length*50
        && new Set(records).size === records.length && records.every(validRecord));
    check(s.runDiscoveries.every(key => s.discoveries.includes(key)));
    check(Array.isArray(s.questClaims) && new Set(s.questClaims).size === s.questClaims.length && s.questClaims.every(id => quests.some(q => q.id === id)));
    const earnedPoints = quests.filter(q=>s.questClaims.includes(q.id)).reduce((n,q)=>n+(q.reward.research??0),0);
    const permanentIncome = quests.filter(q=>s.questClaims.includes(q.id)).reduce((n,q)=>n+(q.reward.permanentIncome??0),0);
    check(integer(s.researchPoints,0,earnedPoints) && s.permanentIncome === permanentIncome);
    check(s.planets && Object.keys(s.planets).length === planets.length && s.planets[planets[0].id]?.owned);
    check(s.boosts===undefined||validateBoostState(s.boosts,s.planets,s.elapsed));
    check(validateCrafting(s.crafting,s));
    check(validateRetail(s.retail,s));
    check(validateLogistics(s.logistics,s));
    check(validateTutorialProgress(s.tutorial));
    const shipIds = new Set();
    const validItem = (item, department) => item && departmentById[department].catalog.some(p=>p.id===item.productId)
        && finite(item.quantity,1e30) && finite(item.value)
        &&(item.unboostedValue===undefined||finite(item.unboostedValue)&&atMost(item.unboostedValue,item.value));
    for (const config of planets) {
        const p = s.planets[config.id], id = config.department;
        check(p && typeof p.owned === 'boolean' && integer(p.transport,1,RULES.maxTransport) && p.engine === 1 && finite(p.nextDispatch,1e12));
        check(p.packaging===undefined||integer(p.packaging,0,packagingMax));
        check(finite(p.legacyTransportBonus,1e20) && p.legacyTransportBonus >= 1);
        check(p.departments && Object.keys(p.departments).length === 1);
        const d = p.departments[id];
        check(d && d.owned === p.owned && integer(d.value,1,ECONOMY.maxProductLevel) && integer(d.speed,1,RULES.maxSpeed));
        check(integer(d.mastery,0,milestoneThresholds(config.milestoneOffset).filter(m=>m.level<=d.value).length) && finite(d.legacyMultiplier,1e20) && d.legacyMultiplier >= 1);
        check(Array.isArray(d.stock) && d.stock.length <= 50 && new Set(d.stock.map(l=>l.productId)).size === d.stock.length
            && d.stock.every(l=>validItem(l,id)) && (p.owned || d.stock.length === 0));
        // Migrated worlds remain owned even if the new research gate moved.
        check(Array.isArray(p.ships) && p.ships.length <= 3000 && (p.owned || p.ships.length === 0));
        if(s.logistics)continue;
        check(!p.owned || p.ships.filter(ship=>!ship.retire).length === p.transport);
        for (const ship of p.ships) {
            check(integer(ship.id,1,s.nextCargoId-1) && !shipIds.has(ship.id)); shipIds.add(ship.id);
            check(ship.planetId === config.id && ['loading','outbound','returning'].includes(ship.state));
            check(ship.retire === undefined || typeof ship.retire === 'boolean');
            check(finite(ship.departedAt,s.elapsed) && finite(ship.arrivesAt,1e12) && ship.arrivesAt >= ship.departedAt && finite(ship.readyAt,1e12));
            check(finite(ship.quantity,1e30) && finite(ship.value) && Array.isArray(ship.items) && ship.items.length<=50
                && ship.items.every(item=>item.department===id && validItem(item,id)));
            check(sameTotal(ship.items.reduce((n,i)=>n+i.quantity,0),ship.quantity) && sameTotal(ship.items.reduce((n,i)=>n+i.value,0),ship.value));
            check(ship.state === 'outbound' || ship.items.length === 0 && ship.quantity === 0 && ship.value === 0);
            check(ship.state !== 'outbound' || ship.quantity > 0 && ship.arrivesAt > s.elapsed);
            check(ship.state !== 'returning' || ship.arrivesAt > s.elapsed);
        }
    }
    check(Array.isArray(s.recent) && s.recent.length<=60 && s.recent.every(r=>finite(r.earned) && r.planets
        && Object.entries(r.planets).every(([id,n])=>s.planets[id] && finite(n))));
    check(s.stats && ['produced','shipped','delivered','earned','runEarned'].every(key=>finite(s.stats[key])));
    check(atMost(s.stats.shipped,s.stats.produced) && atMost(s.stats.delivered,s.stats.shipped) && atMost(s.stats.runEarned,s.stats.earned));
    return clone(input);
}

// Called only after the historical schema passes its original validation.
export function migrateIndustrySave(input) {
    const save = clone(input), s = save.state, previous = s.planets;
    s.planets = Object.fromEntries(planets.map(p=>[p.id,freshPlanet(p)]));
    s.runDiscoveries = []; s.questClaims = []; s.researchPoints = 0; s.permanentIncome = 0;
    const historicalWorlds = Object.fromEntries(legacyPlanets.map(p=>[p.id,p]));
    for (const [planetId, old] of Object.entries(previous)) for (const [id, entry] of Object.entries(old.departments)) {
        const config = homePlanetByDepartment[id], target = s.planets[config.id], d = target.departments[id];
        if (entry.owned) { target.owned = true; d.owned = true; }
        d.value = Math.max(d.value,entry.value); d.speed = Math.min(RULES.maxSpeed,Math.max(d.speed,entry.speed));
        // Retain paid breakthrough benefits, and convert retired engines into a
        // fixed capacity advantage rather than silently deleting the investment.
        d.legacyMultiplier = Math.max(d.legacyMultiplier,breakthroughValue(entry.mastery??0)/milestoneMultiplier(entry.value,config.milestoneOffset));
        if (entry.owned) {
            target.transport = Math.max(target.transport,Math.min(RULES.maxTransport,old.transport));
            target.legacyTransportBonus = Math.max(target.legacyTransportBonus,(1+.02*((old.engine??1)-1))*Math.max(1,old.transport/RULES.maxTransport));
            target.nextDispatch = Math.min(target.nextDispatch,old.nextDispatch);
        }
        for (const lot of entry.stock) {
            const existing = d.stock.find(item=>item.productId===lot.productId);
            if (existing) { existing.quantity+=lot.quantity;existing.value+=lot.value; } else d.stock.push({...lot});
        }
    }
    // Split mixed historical cargo between its new industries without paying,
    // repricing, or discarding a single unit. Overflow ships retire after return.
    for (const batch of s.cargo) {
        const groups = new Map();
        for (const item of batch.items) {
            if (!groups.has(item.department)) groups.set(item.department,[]);
            groups.get(item.department).push(item);
        }
        for (const [id,items] of groups) {
            const config=homePlanetByDepartment[id], p=s.planets[config.id];
            p.owned=true;p.departments[id].owned=true;
            const ship={id:s.nextCargoId++,planetId:config.id,state:'outbound',departedAt:batch.departedAt,
                arrivesAt:Math.max(s.elapsed+1,batch.arrivesAt),readyAt:0,items,
                quantity:items.reduce((n,i)=>n+i.quantity,0),value:items.reduce((n,i)=>n+i.value,0)};
            if(p.ships.length>=p.transport)ship.retire=true;
            p.ships.push(ship);
        }
    }
    for (const config of planets) {
        const p=s.planets[config.id],d=p.departments[config.department];
        if (!p.owned) continue;
        while(p.ships.filter(ship=>!ship.retire).length<p.transport)p.ships.push({id:s.nextCargoId++,planetId:config.id,state:'loading',
            departedAt:s.elapsed,arrivesAt:s.elapsed,readyAt:Math.max(s.elapsed,p.nextDispatch),quantity:0,value:0,items:[]});
        for (const product of departmentById[config.department].catalog) if(product.unlockLevel<=d.value) {
            const key=`${config.department}:${product.id}`;
            s.runDiscoveries.push(key); if(!s.discoveries.includes(key))s.discoveries.push(key);
        }
    }
    // A historical receipt had no per-department attribution. Preserve its exact
    // total on the old world's primary industry's new home for the rolling HUD.
    s.recent=s.recent.map(r=>({earned:r.earned,planets:Object.entries(r.planets).reduce((totals,[id,n])=>{
        const home=homePlanetByDepartment[historicalWorlds[id].departments[0]].id;
        totals[home]=(totals[home]??0)+n;return totals;
    },{})}));
    delete s.cargo;
    s.progressionVersion=4;s.worldLayoutVersion=3;
    return save;
}
