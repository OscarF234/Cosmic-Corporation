import {planetById,planets} from './data.js';
import {RAW_MATERIALS} from './craftingRecipes.js';
import {materialIcon} from './materialArt.js';
import {inventoryAmount as held} from './craftingInventory.js';
import {economyMoney} from './economyFormat.js';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const button=(text,fn)=>{const n=el('button','',text);n.type='button';n.addEventListener('click',fn);return n;};
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
export function createInventoryUI(host,simulation,{onChange=()=>{}}={}){
 const workshop=simulation.workshop,state=()=>simulation.crafting,root=el('section','corporate-inventory');host.append(root);
 const status=el('p','crafting-summary'),masterLabel=el('label','inventory-master'),master=el('input');master.type='checkbox';master.setAttribute('aria-label','Autosell all products and crafted materials');
 masterLabel.append(master,el('strong','','Autosell all products & crafted materials'));root.append(el('h3','','Corporate inventory'),masterLabel,el('p','crafting-summary','Applies to every item, including future unlocks and items hidden by filters. On sells existing stock and future arrivals; off stores delivered products and completed crafts. Turn autosell off for ingredients you want to keep.'),status);
 const controls=el('div','crafting-toolbar'),search=el('input'),kind=el('select'),supplier=el('select'),stockLabel=el('label','inventory-switch'),stockOnly=el('input');
 search.type='search';search.value='';search.placeholder='Search inventory';search.setAttribute('aria-label','Search inventory');kind.setAttribute('aria-label','Inventory product type');supplier.setAttribute('aria-label','Inventory supplier');stockOnly.type='checkbox';stockOnly.setAttribute('aria-label','Only items in stock');stockLabel.append(stockOnly,el('span','','In stock only'));
 for(const [value,label]of [['all','All products'],['raw','Planet products'],['crafted','Crafted materials']]){const o=el('option','',label);o.value=value;kind.append(o);}kind.value='all';
 for(const [value,label]of [['all','All suppliers'],['earth','Earth / crafting'],...planets.filter(p=>simulation.planets[p.id].owned).map(p=>[p.id,p.name])]){const o=el('option','',label);o.value=value;supplier.append(o);}supplier.value='all';controls.append(search,kind,supplier,stockLabel);root.append(controls);
 const grid=el('div','inventory-grid'),empty=el('p','crafting-summary'),pagination=el('div','crafting-toolbar'),pageText=el('span');let page=0,signature='',views=[],items=[];
 const previous=button('Previous',()=>{page--;render();}),next=button('Next',()=>{page++;render();});pagination.append(previous,pageText,next);root.append(grid,empty,pagination);
 function changed(){onChange();refresh();}
 master.addEventListener('change',()=>{if(workshop.toggleAllAutosell(master.checked))changed();});
 for(const input of [search,kind,supplier,stockOnly])input.addEventListener(input===search?'input':'change',()=>{page=0;render();});
 function matching(){return workshop.availableMaterials().filter(r=>r.name.toLowerCase().includes(search.value.toLowerCase())&&(kind.value==='all'||r.kind===kind.value)&&(supplier.value==='all'||(r.planetId??'earth')===supplier.value)&&(!stockOnly.checked||held(state().inventory,r.id)>0)).sort((a,b)=>a.name.localeCompare(b.name));}
 function render(){items=matching();const pages=Math.max(1,Math.ceil(items.length/18));page=Math.max(0,Math.min(page,pages-1));signature=items.map(r=>r.id).join('|');grid.replaceChildren();views=[];
  for(const r of items.slice(page*18,page*18+18)){
   const card=el('article','inventory-item'),heading=el('div','material-row'),quantity=el('strong','inventory-quantity'),detail=el('p','crafting-summary'),label=el('label','inventory-switch'),toggle=el('input'),mode=el('small','crafting-summary');card.dataset.inventoryProduct=r.id;toggle.type='checkbox';toggle.setAttribute('aria-label',`${r.name} autosell toggle`);
   heading.append(materialIcon(r.id),el('strong','',r.name));label.append(toggle,el('span','','Autosell'));const sell=button('Sell stored',()=>{const policy=workshop.policy(r.id),amount=held(state().inventory,r.id)-(policy.mode==='excess'?policy.target:0);if(workshop.sell(r.id,amount))changed();});
   toggle.addEventListener('change',()=>{if(workshop.toggleAutosell(r.id,toggle.checked))changed();});card.append(heading,el('small','crafting-summary',RAW_MATERIALS[r.id]?planetById[r.planetId].name:'Earth / crafted material'),quantity,detail,label,mode,sell);grid.append(card);views.push({r,quantity,detail,toggle,mode,sell});
  }
  empty.textContent=items.length?'':'No matching discovered items. Products enter inventory only when produced, delivered and reserved.';previous.disabled=page===0;next.disabled=page>=pages-1;pageText.textContent=`${page+1} / ${pages}`;refresh(false);
 }
 function refresh(checkStructure=true){
  if(checkStructure&&matching().map(r=>r.id).join('|')!==signature){render();return;}
  const summary=workshop.autosellSummary();master.checked=summary.all;master.indeterminate=summary.mixed;status.textContent=`${summary.total} available items - ${summary.selling} with autosell on. Stored quantities update after cargo deliveries and crafting. Unproduced discoveries remain at zero.`;
  for(const {r,quantity,detail,toggle,mode,sell}of views){const amount=held(state().inventory,r.id),policy=workshop.policy(r.id);quantity.textContent=`${count(amount)} stored`;detail.textContent=`Stored value ${economyMoney(state().inventory[r.id]?.value??0)}${RAW_MATERIALS[r.id]?` - ${count(workshop.pipeline(r.id)-amount)} waiting / incoming`:''}`;toggle.checked=policy.mode!=='store';mode.textContent=policy.mode==='store'?'Keep in inventory':policy.mode==='excess'?`Keep ${count(policy.target)}; sell excess`:'Sell automatically';sell.disabled=amount<=(policy.mode==='excess'?policy.target:0);}
 }
 render();return {refresh,destroy:()=>root.remove()};
}
