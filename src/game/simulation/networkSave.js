import { networkLocations, cargoProfiles, transportTechnologies } from '../data/businessNetwork.js';
import { departments } from '../data/departments.js';

// Keep new network state optional so all version-1 factory saves still import.
// Reject malformed accounting data rather than dropping assets or crediting it.
export function validateNetworkSave(data) {
    if (!data || data.version !== 1) throw new Error('Unsupported network save.');
    const nodeIds = new Set(networkLocations.map(n=>n.id));
    const products = new Map(departments.flatMap(d=>d.catalog.map(p=>[p.id,d.type])));
    const check = (ok) => { if (!ok) throw new Error('Invalid network save.'); };
    const number = (v, max = 1e100) => Number.isFinite(v) && v >= 0 && v <= max;
    const array = (v,max) => Array.isArray(v) && v.length <= max;
    check(array(data.owned,networkLocations.length) && data.owned.includes('canada-hq') && data.owned.every(id=>nodeIds.has(id)));
    check(array(data.routes,1000) && new Set(data.routes.map(r=>r.id)).size === data.routes.length);
    const pairs = new Set();
    for (const route of data.routes) {
        const pair = [route.from,route.to].sort().join('|'); check(!pairs.has(pair)); pairs.add(pair);
        check(typeof route.id === 'string' && route.id.length < 80 && nodeIds.has(route.from) && nodeIds.has(route.to) && route.from !== route.to);
        check(Object.hasOwn(transportTechnologies,route.technology) && [1,2,3].includes(route.quality));
        check(number(route.capacity,100) && route.capacity > 0 && number(route.distance,50000) && number(route.invested,1e12) && number(route.lastUsed,100));
        check(typeof route.paused === 'boolean' && typeof route.refrigerated === 'boolean');
        if (route.id === 'home-market') check(route.from === 'canada-hq' && route.to === 'montreal' && route.builtin === true);
    }
    check(data.routes.some(r=>r.id==='home-market'));
    check(array(data.stock,10000));
    const stockIds = new Set();
    for (const item of data.stock) {
        const id = `${item.factoryId}|${item.productId}`; check(!stockIds.has(id)); stockIds.add(id);
        check(nodeIds.has(item.factoryId) && products.get(item.productId) === item.department && number(item.quantity,1e9) && number(item.value));
    }
    check(array(data.deliveries,50000) && new Set(data.deliveries.map(d=>d[0])).size === data.deliveries.length);
    for (const entry of data.deliveries) {
        check(Array.isArray(entry) && entry.length===2 && typeof entry[0]==='string' && entry[0].length<1000);
        const b = entry[1];
        check(nodeIds.has(b.from) && nodeIds.has(b.to) && products.get(b.productId)===b.department);
        check(number(b.quantity,1e9) && number(b.unitValue) && number(b.unitExpense) && b.unitValue >= b.unitExpense);
        check(number(b.arrivesAt,1e12) && number(b.departedAt,1e12) && b.arrivesAt >= b.departedAt && array(b.path,100) && b.path.every(id=>typeof id==='string' && id.length<80));
    }
    check(array(data.demand,10000) && data.demand.every(e=>Array.isArray(e) && e.length===2 && typeof e[0]==='string' && e[0].length<100 && number(e[1],1000)));
    check(Number.isInteger(data.elapsed) && number(data.elapsed,1e12) && number(data.fraction,1) && data.fraction < 1.000001);
    check(Number.isInteger(data.nextRouteId) && data.nextRouteId > 0 && data.nextRouteId < 1e9);
    check(data.policy && typeof data.policy.exports==='boolean' && number(data.policy.freightBudget,1e12) && number(data.policy.reserve,.8));
    check(data.policy.priority==='balanced' || Object.hasOwn(cargoProfiles,data.policy.priority));
    for (const key of ['produced','delivered','grossRevenue','freightExpense','netRevenue']) check(number(data.stats?.[key]));
    check(array(data.recent,60) && data.recent.every(r=>['revenue','expense','produced','delivered'].every(k=>number(r[k]))));
    check(data.nodeRevenue && typeof data.nodeRevenue==='object' && !Array.isArray(data.nodeRevenue) && Object.entries(data.nodeRevenue).every(([id,v])=>nodeIds.has(id)&&number(v)));
    check(number(data.expenseWindow,1e12) && number(data.expenseCommitted));
    check(array(data.lastDeliveries,12) && data.lastDeliveries.every(d=>nodeIds.has(d.to) && products.has(d.productId) && number(d.quantity,1e9) && number(d.net)));
    return JSON.parse(JSON.stringify(data));
}
