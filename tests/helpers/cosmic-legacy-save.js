import { legacyPlanets } from '../../src/cosmic/data.js';
import { previousWorldDepartments } from '../../src/cosmic/worldMigration.js';

// Historical fixtures must not be manufactured by the current simulation.
export function legacyCosmicSave({curve=3,layout=2}={}) {
    const state={version:1,progressionVersion:curve,worldLayoutVersion:layout,
        money:12345,elapsed:20,fraction:.25,galaxy:0,charters:2,researched:[],discoveries:['fruit:apple'],
        nextCargoId:2,cargo:[],recent:[],stats:{produced:0,shipped:0,delivered:0,earned:0,runEarned:0},planets:{}};
    for(const config of legacyPlanets) {
        const ids=layout===1?previousWorldDepartments[config.id].filter(id=>curve!==1||id!=='frost'):config.departments;
        state.planets[config.id]={owned:config.id==='venus',transport:1,nextDispatch:24,
            departments:Object.fromEntries(ids.map((id,index)=>[id,{owned:config.id==='venus'&&index===0,
                value:1,speed:1,stock:[],...(curve===3?{mastery:0}:{})}]))};
        if(curve===3)state.planets[config.id].engine=1;
    }
    return {version:1,game:'cosmic-corporation',savedAt:100000,state};
}
