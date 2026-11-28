import { HOME_FACTORY_ID, HOME_SYSTEM_ID, STARTER_MARKET_ID } from './planets.js';
// Fictional lane units, not astronomical distances or real-world shipping prices.
const system={system:HOME_SYSTEM_ID,cluster:'dawn-reach',port:true};
export const networkLocations=[
    {...system,id:HOME_FACTORY_ID,name:'Aster Vale',short:'Home colony',kind:'factory',planet:'aster-vale',region:'vale-lanes',x:480,y:470,owned:true,colonization:'established',art:'aster-vale'},
    {...system,id:STARTER_MARKET_ID,name:'Luma Exchange',short:'Orbital food market',kind:'market',planet:null,region:'vale-lanes',x:720,y:300,demand:.65,prices:1,demandKey:'montreal',art:'trading-station'},
    {...system,id:'kite-anchorage',name:'Kite Anchorage',short:'Cargo consortium',kind:'market',planet:null,region:'vale-lanes',x:835,y:490,demand:.7,prices:1.25,accessCost:180,demandKey:'halifax',art:'trading-station'},
    {...system,id:'helio-bazaar',name:'Helio Bazaar',short:'Everyday goods exchange',kind:'market',planet:null,region:'sunward-lanes',x:1030,y:300,demand:.8,prices:1.15,demandKey:'united-states',art:'trading-station'},
    {...system,id:'velour-arcade',name:'Velour Arcade',short:'Premium trading station',kind:'market',planet:null,region:'velour-lanes',x:1240,y:455,demand:1.1,prices:1.5,demandKey:'europe',art:'trading-station'},
    {...system,id:'ember-caravan',name:'Ember Caravan',short:'Frontier market flotilla',kind:'market',planet:null,region:'ember-lanes',x:1070,y:620,demand:1.3,prices:1.65,demandKey:'africa',art:'trading-station'},
];
export const networkRegions=[
    {id:'vale-lanes',name:'Vale Lanes',x:600,y:420},
    {id:'sunward-lanes',name:'Sunward Lanes',x:1030,y:300},
    {id:'velour-lanes',name:'Velour Lanes',x:1240,y:455},
    {id:'ember-lanes',name:'Ember Lanes',x:1070,y:620},
];
export const transportTechnologies={
    shuttle:{name:'Cargo shuttle',color:'#ffd27c',baseCost:45,costPerKm:.065,unitKmCost:.000055,capacity:.8,kmPerSecond:180,maxDistance:2500},
    freighter:{name:'Bulk freighter',color:'#54e0dd',baseCost:170,costPerKm:.025,unitKmCost:.000025,capacity:1.8,kmPerSecond:130,maxDistance:12000},
    courier:{name:'Express courier',color:'#ba99ff',baseCost:270,costPerKm:.045,unitKmCost:.00019,capacity:.7,kmPerSecond:700,maxDistance:16000},
};
export const cargoProfiles={
    fruit:{mass:.7,refrigerated:false,handling:1.05},meat:{mass:1,refrigerated:true,handling:1.2},
    bakery:{mass:.6,refrigerated:false,handling:1.1},beverage:{mass:1.6,refrigerated:false,handling:1.05},
    snack:{mass:.4,refrigerated:false,handling:1},footwear:{mass:.5,refrigerated:false,handling:1},clothing:{mass:.3,refrigerated:false,handling:1},
};
export const NETWORK_RULES={tickSeconds:1,productionPerLine:.24,storagePerLine:70,demandBuffer:18,
    startingFreightBudget:30,recoveryFraction:1,deliveryBucketSeconds:5,baseServiceSeconds:1.2,
    dispatchSpeedBonus:.1,extraScannerBonus:.08,cargoSpeedBonus:.04,liftSpeedBonus:.03,cargoStoragePerLevel:10,liftStoragePerLevel:5};
export const CURVATURE_PROPULSION='CURVATURE PROPULSION';
export const distanceUnits=(a,b)=>Math.round(Math.hypot(b.x-a.x,b.y-a.y)*4);
// Retain this exported identifier for the existing cost/quote API.
export const distanceKm=distanceUnits;
