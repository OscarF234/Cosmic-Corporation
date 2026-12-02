import {planetById,planets} from './data.js';
import {RAW_MATERIALS} from './craftingRecipes.js';
import {materialIcon} from './materialArt.js';
import {inventoryAmount as held} from './craftingInventory.js';
import {economyMoney} from './economyFormat.js';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const button=(text,fn)=>{const n=el('button','',text);n.type='button';n.addEventListener('click',fn);return n;};
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
const PAGE_SIZE=20;

export function createInventoryUI(host,simulation,{onChange=()=>{}}={}){
 const workshop=simulation.workshop,state=()=>simulation.crafting,root=el('section','corporate-inventory');host.append(root);
 const heading=el('div','inventory-heading'),status=el('small','crafting-summary'),masterLabel=el('label','inventory-master'),master=el('input');
 master.type='checkbox';master.setAttribute('aria-label','Autosell all products and crafted materials');
 masterLabel.title='Applies to all current and future items. Enabling sells excess stock and future arrivals. Protected materials and active retail buffers are kept.';
 masterLabel.append(master,el('strong','','Autosell everything'));heading.append(el('h3','','Inventory'),status,masterLabel);root.append(heading);
 const controls=el('div','crafting-toolbar inventory-filters'),search=el('input'),supplier=el('select'),stockLabel=el('label','inventory-switch'),stockOnly=el('input');
 search.type='search';search.placeholder='Search items';search.setAttribute('aria-label','Search inventory');supplier.setAttribute('aria-label','Inventory supplier');stockOnly.type='checkbox';stockLabel.append(stockOnly,el('span','','In stock only'));
 for(const [value,label]of [['all','All suppliers'],['earth','Earth / crafting'],...planets.filter(p=>simulation.planets[p.id].owned).map(p=>[p.id,p.name])]){const o=el('option','',label);o.value=value;supplier.append(o);}supplier.value='all';controls.append(search,supplier,stockLabel);root.append(controls);
 const columns=el('div','inventory-columns'),groups=[];let signature='',views=[];
 for(const [kind,name]of [['raw','Normal products'],['crafted','Crafted items']]){
  const section=el('section','inventory-column'),title=el('h4'),list=el('div','inventory-list'),pagination=el('div','inventory-pagination'),pageText=el('small');
  section.setAttribute('aria-label',name);list.setAttribute('role','list');const group={kind,name,title,list,page:0,pageText};
  group.previous=button('‹',()=>{group.page--;render();});group.previous.setAttribute('aria-label',`Previous ${name.toLowerCase()}`);
  group.next=button('›',()=>{group.page++;render();});group.next.setAttribute('aria-label',`Next ${name.toLowerCase()}`);
  pagination.append(group.previous,pageText,group.next);section.append(title,list,pagination);columns.append(section);groups.push(group);
 }
 root.append(columns);
 function changed(){onChange();refresh();}
 master.addEventListener('change',()=>{if(workshop.toggleAllAutosell(master.checked))changed();});
 for(const input of [search,supplier,stockOnly])input.addEventListener(input===search?'input':'change',()=>{groups.forEach(g=>g.page=0);render();});
 function matching(){return workshop.availableMaterials().filter(r=>r.name.toLowerCase().includes(search.value.toLowerCase())&&(supplier.value==='all'||(r.planetId??'earth')===supplier.value)&&(!stockOnly.checked||held(state().inventory,r.id)>0)).sort((a,b)=>a.name.localeCompare(b.name));}
 function render(){
  const items=matching();signature=items.map(r=>r.id).join('|');views=[];
  for(const group of groups){
   const entries=items.filter(r=>(r.kind==='raw'?'raw':'crafted')===group.kind),pages=Math.max(1,Math.ceil(entries.length/PAGE_SIZE));group.page=Math.max(0,Math.min(group.page,pages-1));group.list.replaceChildren();group.title.textContent=`${group.name} · ${entries.length}`;
   for(const r of entries.slice(group.page*PAGE_SIZE,(group.page+1)*PAGE_SIZE)){
    const row=el('article','inventory-row'),identity=el('div','inventory-identity'),quantity=el('strong','inventory-quantity'),detail=el('small','inventory-row-detail'),actions=el('div','inventory-row-actions'),label=el('label','inventory-switch'),toggle=el('input');
    row.dataset.inventoryProduct=r.id;row.setAttribute('role','listitem');toggle.type='checkbox';toggle.setAttribute('aria-label',`${r.name} autosell toggle`);
    identity.append(el('strong','',r.name),el('small','',RAW_MATERIALS[r.id]?planetById[r.planetId].name:'Crafted at Earth'));label.append(toggle,el('span','','Autosell'));
    const sell=button('Sell',()=>{const amount=workshop.sellable(r.id);if(workshop.sell(r.id,amount))changed();});sell.setAttribute('aria-label',`Sell stored ${r.name}`);
    toggle.addEventListener('change',()=>{if(workshop.toggleAutosell(r.id,toggle.checked))changed();});actions.append(label,sell);row.append(materialIcon(r.id),identity,quantity,detail,actions);group.list.append(row);views.push({r,quantity,detail,toggle,sell});
   }
   if(!entries.length)group.list.append(el('p','inventory-empty','No matching discovered items.'));
   group.previous.disabled=group.page===0;group.next.disabled=group.page>=pages-1;group.pageText.textContent=`${group.page+1} / ${pages}`;group.previous.parentElement.hidden=pages===1;
  }
  refresh(false);
 }
 function refresh(checkStructure=true){
  if(checkStructure&&matching().map(r=>r.id).join('|')!==signature){render();return;}
  const summary=workshop.autosellSummary();master.checked=summary.all;master.indeterminate=summary.mixed;status.textContent=`${summary.total} items · ${summary.selling} autoselling`;
  for(const {r,quantity,detail,toggle,sell}of views){
   const amount=held(state().inventory,r.id),policy=workshop.policy(r.id),incoming=RAW_MATERIALS[r.id]?workshop.pipeline(r.id)-amount:0;
   quantity.textContent=count(amount);quantity.title=`${count(amount)} stored`;
   detail.textContent=`${economyMoney(state().inventory[r.id]?.value??0)} stored${incoming>0?` · ${count(incoming)} incoming`:''}${policy.mode==='excess'?` · Keep ${count(policy.target)}`:''}`;
   const protectedAmount=simulation.retailNetwork.protectedFloor(r.id);if(protectedAmount>0)detail.textContent+=` \u00b7 ${count(protectedAmount)} protected`;
   toggle.checked=policy.mode!=='store';sell.disabled=workshop.sellable(r.id)<=0;
  }
 }
 render();return {refresh,destroy:()=>root.remove()};
}
