import {CosmicSimulation} from '../../../src/cosmic/simulation.js';
import {departmentById} from '../../../src/cosmic/data.js';
import {discoveryProbe} from '../../../scripts/discovery-pacing.mjs';
const s=new CosmicSimulation({materialUpgrades:false});s.planets.aurora.owned=s.planets.aurora.departments.bakery.owned=true;
const pairs=[];
for(const oldLevel of [500,525,1000,2700]){
    const before=s.product('venus','fruit',oldLevel-1).price,after=s.product('venus','fruit',oldLevel).price;
    for(const product of departmentById.bakery.catalog.slice(1)){
        const level=product.unlockLevel-1,newBefore=s.product('aurora','bakery',level).price,newAfter=s.product('aurora','bakery',level+1).price;
        if(before<newBefore&&after>newBefore*1.2&&newAfter>after*2)pairs.push({oldLevel,newLevel:level,before:before/newBefore,after:after/newBefore,newAfter:newAfter/after});
    }
}
const early=discoveryProbe({profile:'balanced',seconds:900,stopAtProduct:10});
const full=discoveryProbe({profile:'balanced',seconds:3600,stopAtProduct:50});
console.log(JSON.stringify({pairs,early:early.products,full:full.products,packing:full.packaging,final:full.final},null,2));
