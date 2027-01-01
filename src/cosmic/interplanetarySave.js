import {planetById} from './data.js';
import {LOGISTICS,SHIP_TYPES,SHIP_EQUIPMENT,planetSupplyMaterials} from './interplanetaryConfig.js';
import {MATERIALS,RAW_MATERIALS} from './craftingRecipes.js';

const number=(n,max=1e290)=>Number.isFinite(n)&&n>=0&&n<=max;
const integer=(n,min=0,max=1e12)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const same=(a,b)=>Math.abs(a-b)<=Math.max(1e-7,Math.abs(b)*1e-10);
export function validateLogistics(s,game){
    if(s===undefined)return true; // Valid historical saves migrate on restore.
    if(!s||s.clockOffset!==undefined&&!integer(s.clockOffset)||s.version!==1||!integer(s.seed,0,0xffffffff)||!Array.isArray(s.ships)||s.ships.length>3000||new Set(s.ships.map(x=>x.id)).size!==s.ships.length||!s.demands||Array.isArray(s.demands))return false;
    if(s.localSupplyVersion!==undefined&&s.localSupplyVersion!==1)return false;
    if(s.supplyUses!==undefined){
        if(!s.supplyUses||typeof s.supplyUses!=='object'||Array.isArray(s.supplyUses))return false;
        for(const [world,uses]of Object.entries(s.supplyUses)){
            if(!game.planets[world]?.owned||!uses||typeof uses!=='object'||Array.isArray(uses))return false;
            const materials=planetSupplyMaterials(planetById[world]);
            for(const [id,use]of Object.entries(uses))if(!materials.includes(id)||!use||!integer(use.cycle)||!number(use.bonusUntil,1e12)||!number(use.strength,.5)||!['production','capacity'].includes(use.kind))return false;
        }
    }
    if(s.localSupplyVersion===1){
        if(!s.supplyInventory||typeof s.supplyInventory!=='object'||Array.isArray(s.supplyInventory))return false;
        for(const [world,inventory]of Object.entries(s.supplyInventory)){
            if(!game.planets[world]?.owned||!inventory||typeof inventory!=='object'||Array.isArray(inventory))return false;
            const materials=planetSupplyMaterials(planetById[world]);
            if(!Object.entries(inventory).every(([id,lot])=>materials.includes(id)&&lot&&number(lot.quantity,1e30)&&lot.quantity>0&&number(lot.value)))return false;
        }
    }
    const location=id=>id==='earth'||!!game.planets[id]?.owned;
    for(const ship of s.ships){
        if(ship.pendingRoute!==undefined){
            const r=ship.pendingRoute;
            if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!['source','destination','mode','materialId'].includes(k)))return false;
            if(r.source===null){if(!ship.source||r.destination!==null||r.mode!=='export'||r.materialId!==null)return false;}
            else {
                if(!location(r.source)||!location(r.destination)||r.source===r.destination||!['export','supply'].includes(r.mode))return false;
                if(r.mode==='export'&&(r.source==='earth'||r.destination!=='earth'||r.materialId!==null))return false;
                if(r.mode==='supply'&&(r.destination==='earth'||!MATERIALS[r.materialId]||r.source!=='earth'&&RAW_MATERIALS[r.materialId]?.planetId!==r.source))return false;
                const equipment=new Set([...(SHIP_TYPES[ship.type]?.equipment??[]),...(Array.isArray(ship.equipment)?ship.equipment:[])]);
                if(r.mode==='supply'&&r.materialId==='product:beverage:bottled-water'&&!equipment.has('water'))return false;
                if([r.source,r.destination].some(id=>planetById[id]?.order>=15)&&!equipment.has('curvature')&&!(ship.legacyPermit&&r.source===ship.legacySource&&r.destination==='earth'))return false;
            }
        }
        if(ship.retire!==undefined&&typeof ship.retire!=='boolean')return false;
        if(ship.parked!==undefined&&typeof ship.parked!=='boolean')return false;
        if(ship.legacyPermit!==undefined&&typeof ship.legacyPermit!=='boolean')return false;
        if(ship.legacyPermit&&!planetById[ship.legacySource])return false;
        if(!integer(ship.id,1,game.nextCargoId-1)||!Object.hasOwn(SHIP_TYPES,ship.type)||!integer(ship.level,1,LOGISTICS.maxShipLevel)
            ||!Array.isArray(ship.equipment)||new Set(ship.equipment).size!==ship.equipment.length||!ship.equipment.every(id=>Object.hasOwn(SHIP_EQUIPMENT,id))
            ||!number(ship.availableAt,1e12)||!['loading','outbound','returning'].includes(ship.state)||!planetById[ship.planetId]
            ||!number(ship.departedAt,game.elapsed)||!number(ship.arrivesAt,1e12)||ship.arrivesAt<ship.departedAt||!number(ship.readyAt,1e12)
            ||!['export','supply'].includes(ship.mode)||!number(ship.quantity,1e30)||!number(ship.value)||!Array.isArray(ship.items)||ship.items.length>50||ship.mode==='supply'&&ship.items.length>1)return false;
        if(ship.source===null){if(ship.destination!==null||ship.state!=='loading'||ship.items.length||ship.quantity||ship.value)return false;}
        else if(!location(ship.source)||!location(ship.destination)||ship.source===ship.destination||ship.source==='earth'&&ship.mode!=='supply'
            ||ship.planetId!==(ship.source==='earth'?ship.destination:ship.source)
            ||ship.mode==='export'&&ship.destination!=='earth'||ship.mode==='supply'&&!MATERIALS[ship.materialId])return false;
        if(ship.state!=='outbound'&&(ship.items.length||ship.quantity||ship.value))return false;
        if(ship.state!=='loading'&&ship.arrivesAt<=game.elapsed)return false;
        if(ship.state==='outbound'&&ship.quantity<=0)return false;
        for(const i of ship.items){
            const id=i.materialId??`product:${i.department}:${i.productId}`;
            if(!MATERIALS[id]||!number(i.quantity,1e30)||i.quantity<=0||!number(i.value)||i.unboostedValue!==undefined&&(!number(i.unboostedValue)||i.unboostedValue>i.value+Math.max(1e-7,Math.abs(i.value)*1e-10)))return false;
            if(ship.mode==='supply'&&i.materialId!==ship.materialId)return false;
        }
        if(!same(ship.items.reduce((n,i)=>n+i.quantity,0),ship.quantity)||!same(ship.items.reduce((n,i)=>n+i.value,0),ship.value))return false;
        if(ship.mode==='supply'&&ship.state==='outbound'&&!integer(ship.demandCycle))return false;
    }
    for(const [world,d] of Object.entries(s.demands)){
        if(!planetById[world]||!integer(d.cycle)||!MATERIALS[d.materialId]||!number(d.quantity,LOGISTICS.demandLimit)||d.quantity<=0
            ||!number(d.delivered,d.quantity)||typeof d.completed!=='boolean'||!number(d.bonusUntil,1e12)||!number(d.strength,.5)||!number(d.activeStrength,.5)
            ||!integer(d.duration,1,LOGISTICS.demandCycle)||!['production','capacity'].includes(d.kind)||!['production','capacity'].includes(d.activeKind))return false;
    }
    // Saved compatibility views must refer to exactly the same assigned ships.
    for(const [id,p] of Object.entries(game.planets)){
        const expected=s.ships.filter(ship=>ship.source&&ship.planetId===id);
        if(!Array.isArray(p.ships)||p.ships.length!==expected.length||p.ships.some(ship=>!expected.some(e=>e.id===ship.id&&JSON.stringify(e)===JSON.stringify(ship))))return false;
    }
    return true;
}
