import {BOOSTS,RETIRED_BOOSTS} from './boosts.js';
import {planetById} from './data.js';
import {planetSupplyMaterials} from './interplanetaryConfig.js';
import {MATERIALS} from './craftingRecipes.js';
import {materialIcon} from './materialArt.js';
import {formatIdleTime} from './offlineEarnings.js';
import {formatNumber} from '../game/ui/formatNumber.js';
import {CRAFTING} from './craftingConfig.js';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const count=n=>n<1000?n.toLocaleString('en-US',{maximumFractionDigits:1}):formatNumber(n);
const effectNames={profit:'product value',production:'production',capacity:'cargo hold',speed:'ship speed',delivery:'delivery value'};
const glyphs={rush:'»'};

export function createPlanetSupport(host,sim,{planetId,onChange=()=>{}}){
    const root=el('section','planet-support'),heading=el('h3','','Boosts and supplies'),list=el('div','planet-support-list');
    root.setAttribute('aria-label','Optional planetary boosts and supplies');list.tabIndex=0;root.append(heading,list);host.append(root);
    function item(name,icon){
        const card=el('article','planet-support-item'),identity=el('div','support-item-heading'),title=el('strong','support-item-name',name),quantity=el('strong','support-item-quantity'),use=el('button','support-use','Use'),description=el('p','support-effect'),active=el('small','support-active');
        use.type='button';identity.append(icon,title);card.append(identity,use,description,quantity,active);list.append(card);
        return {card,identity,title,quantity,use,description,active};
    }
    const supplies=planetSupplyMaterials(planetById[planetId]).map(material=>{
        const supply=item(MATERIALS[material].name,materialIcon(material));
        supply.card.dataset.planetSupply='true';supply.card.dataset.supplyMaterial=material;
        supply.use.addEventListener('click',()=>{if(sim.network.useSupply(planetId,material))onChange();refresh();});
        return {...supply,material};
    });
    const locked=el('p','support-locked',`Supplies · Verdara Level ${CRAFTING.unlockLevel}`);list.append(locked);
    const boosts=Object.values(BOOSTS).filter(def=>!RETIRED_BOOSTS.includes(def.id)).map(def=>{
        const icon=el('span','support-boost-icon',glyphs[def.id]);icon.setAttribute('aria-hidden','true');
        const view=item(def.name,icon);view.card.dataset.planetBoost=def.id;
        view.description.textContent=`${def.scope==='global'?'All planets: ':''}${Object.entries(def.effects).map(([key,value])=>`×${value} ${effectNames[key]}`).join(' · ')} · ${formatIdleTime(def.duration)}`;
        view.description.title=def.description;
        view.use.setAttribute('aria-label',`Use ${def.name}`);
        view.use.addEventListener('click',()=>{if(sim.activateBoost(def.id,planetId))onChange();refresh();});
        return {def,...view};
    });
    function refresh(){
        locked.hidden=sim.crafting.unlocked;
        for(const supply of supplies){
            supply.card.hidden=!sim.crafting.unlocked;
            if(!sim.crafting.unlocked)continue;
            const d=sim.network.supplyOffer(planetId,supply.material),held=d.stocked;
            supply.quantity.textContent=`${count(held)} / ${count(d.quantity)}`;supply.quantity.title='Available on this planet / required to use';
            supply.use.disabled=d.completed||held+1e-7<d.quantity;supply.use.setAttribute('aria-label',`Use ${MATERIALS[d.materialId].name} on this planet`);
            supply.use.title=d.completed?'Used this supply cycle':held+1e-7<d.quantity?`${count(d.quantity-held)} more needed on this planet`:'Consume local supplies and activate the effect';
            supply.description.textContent=`+${Math.round(d.strength*100)}% ${d.kind==='capacity'?'cargo capacity':'production'} · ${formatIdleTime(d.duration)}`;
            supply.description.title='Use once per supply cycle. The strongest active supply bonus for each effect applies.';
            supply.active.textContent=d.bonusUntil>sim.elapsed?`Active · ${formatIdleTime(d.bonusUntil-sim.elapsed)} left`:d.incoming>0?`${count(d.incoming)} incoming`:d.completed?'Used this cycle':'';
        }
        for(const view of boosts){
            const offer=sim.boostOffer(view.def.id,planetId),target=view.def.scope==='global'?null:planetId;
            const active=sim.boosts.active.find(b=>b.type===view.def.id&&b.planetId===target&&b.endsAt>sim.elapsed);
            view.card.hidden=offer.count===0&&!active;view.quantity.textContent=count(offer.count);view.quantity.title='Boosts in inventory';view.use.disabled=!offer.canBuy;
            view.use.title=offer.canBuy?(offer.extending?'Extend the active boost duration':'Activate this boost'):offer.reason;
            view.active.textContent=active?`Active · ${formatIdleTime(active.endsAt-sim.elapsed)} left`:'';
        }
    }
    refresh();return {refresh,destroy:()=>root.remove()};
}
