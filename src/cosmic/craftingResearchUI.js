import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID,craftingSeconds} from './craftingResearch.js';
import {CRAFTING_RECIPE_BY_ID} from './craftingRecipes.js';
import {materialIcon} from './materialArt.js';
import {economyMoney} from './economyFormat.js';
import {markAffordable} from './purchaseAlerts.js';
import './craftingResearch.css';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:1});

export function createCraftingResearchUI(host,simulation,{onPurchase=()=>{},feedback=()=>{}}={}){
    const workshop=simulation.workshop,root=el('section','workshop-research');
    const summary=el('p','workshop-research-summary'),status=el('p','workshop-research-status');
    status.setAttribute('role','status');
    root.append(el('h3','','Workshop Research'),summary,
        el('p','panel-note','Pressed Apple Juice is available when crafting opens at Verdara level 500. Research recipes, shorter cycles and extra stations here. Purchases are permanent; new speeds apply when a job starts.'),status);
    const grid=el('div','workshop-research-grid'),views=new Map();
    for(const branch of ['Recipes','Speed','Stations']){
        const column=el('section','workshop-research-branch');column.append(el('h4','',branch));grid.append(column);
        for(const tech of CRAFTING_RESEARCH.filter(t=>t.branch===branch)){
            const card=el('article','workshop-tech'),heading=el('div','workshop-tech-heading'),state=el('small','workshop-tech-state');
            card.dataset.workshopResearch=tech.id;
            heading.append(tech.recipe?materialIcon(tech.recipe):el('span','workshop-tech-symbol',tech.speed?'»':'▦'),el('h4','',tech.name));
            const requirement=el('p','workshop-tech-requirement'),items=el('div','workshop-tech-items'),benefit=el('p','workshop-tech-benefit');
            const buy=el('button','research-buy');buy.type='button';
            buy.addEventListener('click',()=>{
                if(!workshop.buyResearch(tech.id)){status.textContent='Gather the listed materials and funds first.';refresh();return;}
                status.textContent=`${tech.name} researched.`;feedback(card);onPurchase();refresh();
            });
            const costs=tech.materials.map(i=>{
                const row=el('div','workshop-tech-item'),label=el('span');row.append(materialIcon(i.id),label);items.append(row);return {row,label};
            });
            card.append(state,heading,el('p','',tech.description),benefit,requirement,items,buy);column.append(card);
            views.set(tech.id,{card,state,requirement,benefit,buy,costs});
        }
    }
    root.append(grid);host.append(root);
    function refresh(){
        summary.textContent=`${workshop.slots} / 4 crafting stations · ${workshop.bonuses.speed.toFixed(2)}× crafting speed · Apple juice: ${workshop.seconds('crafted:pressed-apple-juice')}s per batch`;
        for(const tech of CRAFTING_RESEARCH){
            const offer=workshop.researchOffer(tech.id),v=views.get(tech.id);
            v.card.className=`workshop-tech ${offer.done?'researched':offer.available?'available':'locked'}`;
            v.state.textContent=offer.done?'COMPLETE':offer.requirement?'LOCKED':offer.canBuy?'AVAILABLE':offer.requirements.some(i=>i.missing)?'MATERIALS NEEDED':'SAVING';
            const parents=tech.requires.map(id=>CRAFTING_RESEARCH_BY_ID[id].name).join(' + ');
            v.requirement.textContent=offer.done?'Permanent research':offer.requirement||`Verdara Lv ${tech.level}${parents?` · ${parents}`:''}`;
            v.benefit.textContent=tech.recipe?`${CRAFTING_RECIPE_BY_ID[tech.recipe].name} · ${workshop.seconds(tech.recipe)}s / ${CRAFTING_RECIPE_BY_ID[tech.recipe].output} materials`
                :tech.speed?`Apple juice ${workshop.seconds('crafted:pressed-apple-juice')}s → ${offer.done?workshop.seconds('crafted:pressed-apple-juice'):craftingSeconds(CRAFTING_RECIPE_BY_ID['crafted:pressed-apple-juice'],[...simulation.crafting.researched,tech.id])}s · all recipes improve`
                :`Capacity: ${tech.id.at(-1)} concurrent jobs`;
            offer.requirements.forEach((item,index)=>{const view=v.costs[index];view.row.hidden=offer.done;view.row.classList.toggle('missing',!!item.missing);view.label.textContent=`${item.name} · ${count(item.held)} / ${count(item.quantity)}`;});
            v.buy.textContent=offer.done?'✓ RESEARCHED':`Research · ${economyMoney(offer.cost)}`;
            v.buy.disabled=!offer.canBuy;markAffordable(v.buy,offer.canBuy);
            v.buy.setAttribute('aria-label',offer.done?`${tech.name} complete`:`Research ${tech.name} for ${economyMoney(offer.cost)}${offer.requirements.map(i=>`, ${i.quantity} ${i.name}`).join('')}`);
        }
    }
    refresh();return {refresh,destroy:()=>root.remove()};
}
