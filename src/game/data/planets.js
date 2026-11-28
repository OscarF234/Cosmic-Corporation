// A planet owns exactly one factory/port identity. Markets are orbital destinations.
export const HOME_FACTORY_ID='aster-vale';
export const STARTER_MARKET_ID='luma-exchange';
export const HOME_SYSTEM_ID='lumen-reach';
export const planets=[{
    id:'aster-vale',factoryId:HOME_FACTORY_ID,name:'Aster Vale',system:HOME_SYSTEM_ID,
    status:'colonized',specialization:'Hydroponics & everyday goods',portName:'Vale Spaceport',
    description:'Jade terraces, violet skies and a single ambitious factory beneath the rings.',
    productionBonus:{fruit:.1,meat:.1,bakery:.1,beverage:.1,snack:.1},operatingRate:.025,
    artwork:'./assets/aster-vale/aster-vale.png',
}];
export const homePlanet=planets[0];
export function validatePlanetHubs(nodes) {
    const occupied=new Set();
    for(const node of nodes.filter(n=>n.kind==='factory')){
        if(!node.planet||occupied.has(node.planet))throw new Error('Each planet supports one factory hub.');
        occupied.add(node.planet);
    }
    return true;
}
