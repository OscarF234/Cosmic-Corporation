// Compatibility boundary: never expose historical Earth names in the active world.
export const legacyNodeIds={
    'canada-hq':'aster-vale',montreal:'luma-exchange',halifax:'kite-anchorage',
    'united-states':'helio-bazaar',europe:'velour-arcade',africa:'ember-caravan',
};
const technologies={road:'shuttle',sea:'freighter',air:'courier'};
const node=id=>legacyNodeIds[id]??id;
const compound=id=>typeof id==='string'?id.split('|').map(node).join('|'):id;
const records=value=>Object.fromEntries(Object.entries(value??{}).map(([id,item])=>[node(id),item]));
export function migratePlanetNetwork(input) {
    if(!input||input.version===3)return input;
    if(![1,2].includes(input.version))throw new Error('Unsupported network save.');
    const data=JSON.parse(JSON.stringify(input));
    data.owned=data.owned?.map(node);
    data.routes=data.routes?.map(r=>({...r,from:node(r.from),to:node(r.to),technology:technologies[r.technology]??r.technology}));
    data.stock=data.stock?.map(s=>({...s,factoryId:node(s.factoryId)}));
    data.deliveries=data.deliveries?.map(([id,b])=>[compound(id),{...b,from:node(b.from),to:node(b.to)}]);
    data.demand=data.demand?.map(([key,n])=>[compound(key),n]);
    data.nodeRevenue=records(data.nodeRevenue);
    data.lastDeliveries=data.lastDeliveries?.map(b=>({...b,to:node(b.to)}));
    for(const recent of data.recent??[])if(recent.markets)recent.markets=records(recent.markets);
    if(data.version===2){
        data.markets.reservations=data.markets.reservations.map(([key,r])=>[compound(key),r]);
        data.assignments=data.assignments.map(a=>({...a,id:compound(a.id),factoryId:node(a.factoryId),marketId:node(a.marketId)}));
        data.marketAccounts=records(data.marketAccounts);data.factoryAccounts=records(data.factoryAccounts);
        data.version=3;
    }
    // Version 1 still needs BusinessNetwork's established supplier/clock migration.
    return data;
}
