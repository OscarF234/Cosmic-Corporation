// All rewards are deterministic and earned through play. Inventory never decays.
// Different families add their bonuses to the same effect; within one family
// the strongest matching effect
// wins. Reusing the same boost extends duration, never raises its strength.
export const BOOST_CONFIG=Object.freeze({
    stacking:'strongest-per-family-and-effect; add-different-family-bonuses',
    starter:{},
    questRewards:{'research:curvature':{rush:1}},
    milestoneReward:{},prestigeReward:{rush:1}
});
// Legacy definitions remain readable so existing inventory and active effects
// survive save migration. Only current boosts appear in player controls.
export const RETIRED_BOOSTS=Object.freeze(['market','overdrive','freight']);
export const BOOSTS=Object.freeze({
    market:{id:'market',name:'Market Rally',rarity:'Common',family:'profit',scope:'global',duration:1200,
        effects:{profit:2},description:'Double the value of newly produced goods across the corporation.'},
    overdrive:{id:'overdrive',name:'Factory Overdrive',rarity:'Uncommon',family:'production',scope:'planet',duration:900,
        effects:{production:3},description:'Triple production on one planet. Shipping capacity still matters.'},
    freight:{id:'freight',name:'Freight Window',rarity:'Uncommon',family:'logistics',scope:'planet',duration:1200,
        effects:{capacity:2,speed:1.25},description:'Double cargo capacity and increase ship speed by 25% on one planet. Current trips keep their arrival time.'},
    rush:{id:'rush',name:'Delivery Rush',rarity:'Rare',family:'delivery',scope:'global',duration:300,
        effects:{delivery:3},description:'Add +200% ordinary delivery value while active. Temporary profit bonuses stack additively.'}
});
export const createBoostState=()=>({inventory:{...BOOST_CONFIG.starter},active:[],claims:['welcome']});
export const deliveryRevenue=(value,unboostedValue,multiplier)=>value+unboostedValue*(multiplier-1);
const neutral=Object.freeze({profit:1,production:1,capacity:1,speed:1,delivery:1});
export function boostModifiers(state,planetId,time,definitions=BOOSTS) {
    if(!state.active.length)return neutral;
    const families=new Map();
    for(const active of state.active) {
        if(active.startsAt>time||active.endsAt<=time||active.planetId!==null&&active.planetId!==planetId)continue;
        const definition=definitions[active.type],family=families.get(definition.family)??{};
        for(const [key,factor] of Object.entries(definition.effects))family[key]=Math.max(family[key]??1,factor);
        families.set(definition.family,family);
    }
    const result={profit:1,production:1,capacity:1,speed:1,delivery:1};
    for(const family of families.values())for(const [key,factor] of Object.entries(family))result[key]+=factor-1;
    return result;
}
export function validateBoostState(state,planets,elapsed) {
    if(!state||typeof state.inventory!=='object'||!state.inventory||Array.isArray(state.inventory)
        ||!Object.entries(state.inventory).every(([id,n])=>Object.hasOwn(BOOSTS,id)&&Number.isSafeInteger(n)&&n>=0)
        ||!Array.isArray(state.claims)||state.claims.length>1e6||new Set(state.claims).size!==state.claims.length
        ||!state.claims.every(key=>typeof key==='string'&&key.length<=150)
        ||!Array.isArray(state.active)||state.active.length>Object.keys(planets).length*Object.keys(BOOSTS).length)return false;
    const unique=new Set();
    return state.active.every(active=>{
        if(!active||typeof active!=='object')return false;
        const def=Object.hasOwn(BOOSTS,active.type)?BOOSTS[active.type]:null,key=`${def?.family}:${active.planetId}`;
        if(!def||unique.has(key)||!(def.scope==='global'?active.planetId===null:planets[active.planetId]?.owned)
            ||!Number.isSafeInteger(active.startsAt)||active.startsAt<0||active.startsAt>elapsed+1
            ||!Number.isSafeInteger(active.endsAt)||active.endsAt<=active.startsAt)return false;
        unique.add(key);return true;
    });
}
