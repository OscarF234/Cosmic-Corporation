import {planets,planetById,departmentById,researchById} from './data.js';
import {freshPlanet} from './simulation.js';
import {quests} from './quests.js';
const clone=o=>JSON.parse(JSON.stringify(o));
const check=ok=>{if(!ok)throw Error('This save contains invalid corporation data.');};
const finite=n=>Number.isFinite(n)&&n>=0&&n<=1e290;
export function prepareBuild5Save(input){
    const s=input?.state;if(!s||![3,4].includes(s.worldLayoutVersion))return input;
    if(s.worldLayoutVersion===3&&!s.manufacturing&&!s.universe1)return input;
    const save=clone(input),state=save.state,original=clone(s);
    check(finite(s.money)&&Number.isInteger(s.elapsed)&&s.elapsed>=0&&s.stats&&Object.values(s.stats).every(finite));
    if(s.manufacturing)check(Number.isSafeInteger(s.manufacturing.tokens)&&s.manufacturing.tokens>=0);
    if(s.worldLayoutVersion===4){
        const ids=['venus','aurora','mars','elysium','europa','vegetable','alien','mineral','vitarion','asterelle'];
        check(s.planets&&Object.keys(s.planets).length===ids.length&&ids.every(id=>s.planets[id]));
        for(const p of Object.values(s.planets)){check(typeof p.owned==='boolean'&&Array.isArray(p.ships));for(const d of Object.values(p.departments))check(Number.isInteger(d.value)&&d.value>=1&&d.value<=10000&&Array.isArray(d.stock));}
        state.planets=Object.fromEntries(planets.map(p=>[p.id,s.planets[p.id]??s.retired?.state?.planets?.[p.id]??freshPlanet(p)]));
        state.nextCargoId=Math.max(s.nextCargoId,s.retired?.state?.nextCargoId??1);
        state.worldLayoutVersion=3;
    }
    const validRecord=key=>{const [department,id]=key.split(':');return departmentById[department]?.catalog.some(p=>p.id===id);};
    state.discoveries=state.discoveries.filter(validRecord);state.runDiscoveries=state.runDiscoveries.filter(validRecord);
    state.researched=state.researched.filter(id=>researchById[id]);
    // Preserve purchased supported research only when all its original parents remain.
    let changed=true;while(changed){const prior=state.researched.length;state.researched=state.researched.filter(id=>researchById[id].requires.every(p=>state.researched.includes(p)));changed=prior!==state.researched.length;}
    state.questClaims=state.questClaims.filter(id=>quests.some(q=>q.id===id));
    state.permanentIncome=quests.filter(q=>state.questClaims.includes(q.id)).reduce((n,q)=>n+(q.reward.permanentIncome??0),0);
    const points=quests.filter(q=>state.questClaims.includes(q.id)).reduce((n,q)=>n+(q.reward.research??0),0);state.researchPoints=Math.min(state.researchPoints,points);
    state.recent=state.recent.map(r=>({...r,planets:Object.fromEntries(Object.entries(r.planets).filter(([id])=>planetById[id]))}));
    if(state.boosts)state.boosts.active=state.boosts.active.filter(b=>b.planetId===null||state.planets[b.planetId]?.owned);
    state.legacyFeatures={version:1,sourceState:original};
    delete state.manufacturing;delete state.universe1;delete state.retired;
    return save;
}
