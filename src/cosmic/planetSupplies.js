import {planetById} from './data.js';
import {RAW_MATERIALS} from './craftingRecipes.js';
import {addMaterial,consumeMaterials} from './craftingInventory.js';
import {planetSupplyMaterials,LOGISTICS} from './interplanetaryConfig.js';

export function migrateLocalSupplies(state){
    state.supplyUses??={};
    if(state.localSupplyVersion!==undefined)return;
    state.supplyInventory??={};
    // Partial historical deliveries were already physically received. Completed
    // requests spent their goods and keep their existing bonus without a refill.
    for(const [world,d]of Object.entries(state.demands))if(!d.completed&&d.delivered>0){
        const inventory=state.supplyInventory[world]??={};addMaterial(inventory,d.materialId,d.delivered,0);
    }
    state.localSupplyVersion=1;
}

export function localSupplyQuantity(sim,world,material){
    if(!sim.planets[world]?.owned)return 0;
    const stored=sim.logistics.supplyInventory?.[world]?.[material]?.quantity??0,raw=RAW_MATERIALS[material];
    const produced=raw?.planetId===world?sim.planets[world].departments[raw.department].stock
        .filter(l=>l.productId===raw.productId).reduce((n,l)=>n+l.quantity,0):0;
    return stored+produced;
}

// Each relevant supply can be used once per request cycle. Supplies improving
// the same effect use the strongest active bonus, rather than multiplying it.
export function planetSupplyOffer(sim,world,material){
    if(!planetById[world]||!sim.planets[world]?.owned)return null;
    const current=sim.network.ensureDemand(world);
    if(!planetSupplyMaterials(planetById[world]).includes(material))return null;
    const used=sim.logistics.supplyUses?.[world]?.[material];
    const completed=used?.cycle===current.cycle||(material===current.materialId&&current.completed);
    const incoming=sim.network.tickIncoming?(sim.network.tickIncoming.get(`${world}:${current.cycle}:${material}`)??0):sim.logistics.ships
        .filter(s=>s.mode==='supply'&&s.destination===world&&s.materialId===material&&s.state==='outbound'&&s.demandCycle===current.cycle).reduce((n,s)=>n+s.quantity,0);
    const stocked=localSupplyQuantity(sim,world,material);
    return {...current,materialId:material,completed,incoming,stocked,
        bonusUntil:Math.max(used?.bonusUntil??0,material===current.materialId?current.bonusUntil:0),
        remaining:completed?0:Math.max(0,current.quantity-stocked-incoming),
        endsAt:(current.cycle+1)*LOGISTICS.demandCycle-(sim.logistics.clockOffset??0)};
}

export function usePlanetSupply(sim,world,material){
    if(!planetById[world]||!sim.planets[world].owned||!sim.crafting.unlocked)return false;
    material??=sim.network.ensureDemand(world).materialId;
    const demand=planetSupplyOffer(sim,world,material),current=sim.logistics.demands[world];
    if(!demand)return false;
    const available=localSupplyQuantity(sim,world,demand.materialId);
    if(demand.completed||available+1e-7<demand.quantity)return false;
    const needed=Math.min(demand.quantity,available),inventory=sim.logistics.supplyInventory[world]??{},stored=Math.min(needed,inventory[demand.materialId]?.quantity??0);
    // Check the complete quantity before touching either physical stock owner.
    if(stored&&consumeMaterials(inventory,[{id:demand.materialId,quantity:stored}])===null)return false;
    let remaining=needed-stored;
    const raw=RAW_MATERIALS[demand.materialId];
    if(remaining>0){
        const d=sim.planets[world].departments[raw.department];
        for(const lot of d.stock){
            if(lot.productId!==raw.productId||remaining<=0)continue;
            const used=Math.min(remaining,lot.quantity),fraction=used/lot.quantity;
            lot.unboostedValue=(lot.unboostedValue??lot.value)*(1-fraction);lot.value*=1-fraction;lot.quantity-=used;remaining-=used;
        }
        d.stock=d.stock.filter(l=>l.quantity>1e-9);
    }
    const uses=sim.logistics.supplyUses[world]??={};
    uses[material]={cycle:demand.cycle,bonusUntil:sim.elapsed+demand.duration,strength:demand.strength,kind:demand.kind};
    if(material===current.materialId){current.completed=true;current.delivered=demand.quantity;current.bonusUntil=sim.elapsed+demand.duration;current.activeKind=demand.kind;current.activeStrength=demand.strength;}
    sim.emit({kind:'planetDemand',planetId:world,strength:demand.strength,bonus:demand.kind});return true;
}
