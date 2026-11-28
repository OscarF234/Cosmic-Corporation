import { migratePlanetNetwork } from './planetMigration.js';
import { networkLocations, cargoProfiles, transportTechnologies } from '../data/businessNetwork.js';
import { departments } from '../data/departments.js';

// Keep new network state optional so all version-1 factory saves still import.
// Reject malformed accounting data rather than dropping assets or crediting it.
export function validateNetworkSave(data) {
    data=migratePlanetNetwork(data);
    if (!data || ![1,3].includes(data.version)) throw new Error('Unsupported network save.');
    const nodeIds = new Set(networkLocations.map(n=>n.id));
    const products = new Map(departments.flatMap(d=>d.catalog.map(p=>[p.id,d.type])));
    const check = (ok) => { if (!ok) throw new Error('Invalid network save.'); };
    const number = (v, max = 1e100) => Number.isFinite(v) && v >= 0 && v <= max;
    const array = (v,max) => Array.isArray(v) && v.length <= max;
    check(array(data.owned,networkLocations.length) && data.owned.includes('aster-vale') && data.owned.every(id=>nodeIds.has(id)));
    check(array(data.routes,1000) && new Set(data.routes.map(r=>r.id)).size === data.routes.length);
    const pairs = new Set();
    for (const route of data.routes) {
        const pair = [route.from,route.to].sort().join('|'); check(!pairs.has(pair)); pairs.add(pair);
        check(typeof route.id === 'string' && route.id.length < 80 && nodeIds.has(route.from) && nodeIds.has(route.to) && route.from !== route.to);
        check(Object.hasOwn(transportTechnologies,route.technology) && [1,2,3].includes(route.quality));
        check(number(route.capacity,100) && route.capacity > 0 && number(route.distance,50000) && number(route.invested,1e12) && number(route.lastUsed,100));
        check(typeof route.paused === 'boolean' && typeof route.refrigerated === 'boolean');
        if (route.id === 'home-market') check(route.from === 'aster-vale' && route.to === 'luma-exchange' && route.builtin === true);
    }
    check(data.routes.some(r=>r.id==='home-market'));
    check(array(data.stock,10000));
    const stockIds = new Set();
    for (const item of data.stock) {
        const id = `${item.factoryId}|${item.productId}`; check(!stockIds.has(id)); stockIds.add(id);
        check(nodeIds.has(item.factoryId) && products.get(item.productId) === item.department && number(item.quantity,1e9) && number(item.value) && (item.operatingCost===undefined || number(item.operatingCost)));
    }
    check(array(data.deliveries,50000) && new Set(data.deliveries.map(d=>d[0])).size === data.deliveries.length);
    for (const entry of data.deliveries) {
        check(Array.isArray(entry) && entry.length===2 && typeof entry[0]==='string' && entry[0].length<1000);
        const b = entry[1];
        check(nodeIds.has(b.from) && nodeIds.has(b.to) && products.get(b.productId)===b.department);
        check(number(b.quantity,1e9) && number(b.unitValue) && number(b.unitExpense) && b.unitValue+1e-8 >= b.unitExpense+(b.unitOperatingCost??0)+(b.unitImportCost??0) && (b.unitOperatingCost===undefined||number(b.unitOperatingCost)) && (b.unitImportCost===undefined||number(b.unitImportCost)));
        check(number(b.arrivesAt,1e12) && number(b.departedAt,1e12) && b.arrivesAt >= b.departedAt && array(b.path,100) && b.path.every(id=>typeof id==='string' && id.length<80));
    }
    check(array(data.demand,10000) && data.demand.every(e=>Array.isArray(e) && e.length===2 && typeof e[0]==='string' && e[0].length<100 && number(e[1],1000)));
    check(Number.isInteger(data.elapsed) && number(data.elapsed,1e12) && number(data.fraction,1) && data.fraction < 1.000001);
    check(Number.isInteger(data.nextRouteId) && data.nextRouteId > 0 && data.nextRouteId < 1e9);
    check(data.policy && typeof data.policy.exports==='boolean' && number(data.policy.freightBudget,1e12) && number(data.policy.reserve,.8));
    check(data.policy.priority==='balanced' || Object.hasOwn(cargoProfiles,data.policy.priority));
    for (const key of ['produced','delivered','grossRevenue','freightExpense','netRevenue']) check(number(data.stats?.[key]));
    check(array(data.recent,60) && data.recent.every(r=>['revenue','expense','produced','delivered'].every(k=>number(r[k]))));
    check(data.recent.every(r=>r.departments===undefined||(r.departments&&typeof r.departments==='object'&&!Array.isArray(r.departments)&&Object.entries(r.departments).every(([id,value])=>Object.hasOwn(cargoProfiles,id)&&number(value)))));
    check(data.nodeRevenue && typeof data.nodeRevenue==='object' && !Array.isArray(data.nodeRevenue) && Object.entries(data.nodeRevenue).every(([id,v])=>nodeIds.has(id)&&number(v)));
    check(number(data.expenseWindow,1e12) && number(data.expenseCommitted));
    check(array(data.lastDeliveries,12) && data.lastDeliveries.every(d=>nodeIds.has(d.to) && products.has(d.productId) && number(d.quantity,1e9) && number(d.net)));
    if(data.version===3) {
        const m=data.markets;
        check(m && Number.isInteger(m.seed) && number(m.seed,4294967295) && number(m.clockOrigin,1e12) && number(m.cycleSeconds,604800) && m.cycleSeconds>=10);
        check(array(m.reservations,10000) && m.reservations.every(entry=>{
            if(!Array.isArray(entry)||entry.length!==2||typeof entry[0]!=='string')return false;
            const [market,category]=entry[0].split('|'),reservation=entry[1];
            return networkLocations.some(n=>n.id===market&&n.kind==='market')&&Object.hasOwn(cargoProfiles,category)&&reservation&&Number.isInteger(reservation.cycle)&&number(reservation.cycle,1e12)&&number(reservation.quantity,1e9);
        }));
        check(array(data.assignments,10000) && new Set(data.assignments.map(a=>a.id)).size===data.assignments.length);
        for(const a of data.assignments) {
            check(networkLocations.some(n=>n.id===a.factoryId&&n.kind==='factory')&&networkLocations.some(n=>n.id===a.marketId&&n.kind==='market')&&Object.hasOwn(cargoProfiles,a.department));
            check(a.productId===null||products.get(a.productId)===a.department);
            check(a.id===`${a.factoryId}|${a.marketId}|${a.department}|${a.productId??'*'}`&&['demand','fixed','excess'].includes(a.mode));
            check(Number.isInteger(a.priority)&&number(a.priority,5)&&number(a.allocation,1)&&a.allocation>0&&number(a.unitsPerMinute,1e6)&&a.unitsPerMinute>0&&number(a.minProfit));
            check(Number.isInteger(a.window)&&number(a.window,1e12)&&number(a.shipped,1e9));
        }
        for(const accounts of [data.marketAccounts,data.factoryAccounts])check(accounts&&typeof accounts==='object'&&!Array.isArray(accounts)&&Object.entries(accounts).every(([id,entry])=>nodeIds.has(id)&&['gross','freight','operating','imports','net','units'].every(k=>number(entry?.[k]))));
        check(number(data.lastWallTime,1e12)&&number(data.pendingOffline,1e12));
        check(number(data.stats.operatingExpense)&&number(data.stats.importExpense));
        check(data.recent.every(r=>(r.freight===undefined||number(r.freight))&&r.markets&&typeof r.markets==='object'&&Object.entries(r.markets).every(([id,n])=>nodeIds.has(id)&&number(n))));
    }
    return JSON.parse(JSON.stringify(data));
}
