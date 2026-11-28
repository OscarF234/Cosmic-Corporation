import { fruitProgress } from '../data/products.js';

// A read-only projection for the world HUD, not another economy calculation.
export function factoryReadout(simulation,index) {
    const network=simulation.network,shop=simulation.stalls[index];
    const lines=simulation.productionLines(),department=shop.type;
    const stock=network.inventory(),capacity=lines.reduce((n,p)=>n+p.capacity,0);
    const full=stock.reduce((n,p)=>n+p.quantity,0)>=capacity-.001;
    const assignments=network.assignments.items.filter(a=>a.department===department);
    const quotes=assignments.map(a=>network.shipmentQuote(a.factoryId,a.marketId,a.department,a.productId)).filter(q=>q.available&&q.net>0);
    const rate=lines.filter(p=>p.shopIndex===index).reduce((n,p)=>n+p.rate,0);
    const inTransit=[...network.deliveries.values()].filter(b=>b.department===department).reduce((n,b)=>n+b.quantity,0);
    const deliveredPerMinute=network.recent.reduce((n,r)=>n+(r.departments?.[department]??0),0)*60/Math.max(1,network.recent.length);
    // Upper bound at current recipe prices: explicitly potential, not a sale forecast.
    const potential=rate*60*Math.max(0,...quotes.map(q=>q.net));
    return {full,rate,inTransit,deliveredPerMinute,potential,
        ready:stock.filter(p=>p.department===department).reduce((n,p)=>n+p.quantity,0),
        status:full?'STORAGE FULL':quotes.length?'PROCESSING':'NO EXPORT / STOCKING',
        progress:shop.displayLevels.map(level=>fruitProgress(level.product,shop.catalog))};
}
