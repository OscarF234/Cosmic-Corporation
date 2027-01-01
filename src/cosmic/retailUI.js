import {RETAIL,RETAILERS,RETAILER_BY_ID} from './retailConfig.js';
import {MATERIALS,RAW_MATERIALS} from './craftingRecipes.js';
import {planetById} from './data.js';
import {materialIcon} from './materialArt.js';
import {inventoryAmount as held} from './craftingInventory.js';
import {economyMoney,economyRate} from './economyFormat.js';
import {createWorkshopStats} from './workshopStats.js';
import {createFeatureLock} from './featureLock.js';
import {CRAFTING} from './craftingConfig.js';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const button=(text,fn)=>{const n=el('button','',text);n.type='button';n.addEventListener('click',fn);return n;};
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
const input=(value,label,max=1e12)=>{const n=el('input');n.type='number';n.min=0;n.max=max;n.step=1;n.value=value;n.setAttribute('aria-label',label);return n;};
export function createRetailUI(host,sim,{onChange=()=>{},onManufacturing=()=>{},onExports=()=>{}}={}){
 const net=sim.retailNetwork,root=el('section','retail-network'),status=el('p','crafting-status');host.append(root);
 let selected=Object.keys(sim.retail.businesses)[0]??RETAILERS.find(d=>!net.requirements(d.id).length)?.id??RETAILERS[0].id,hooks=[],signature='';
 const act=(fn,message='Saved.')=>{const result=fn();status.textContent=result===false?'Check the requirements and available funds.':message;if(result!==false)onChange();render();};
 function render(){hooks=[];root.replaceChildren();signature=structure();
  if(!net.unlocked){root.append(createFeatureLock(`Own Stridion (Planet 5) \u00b7 Verdara Level ${CRAFTING.unlockLevel}`));return;}
  const stats=createWorkshopStats([
   ['Wholesale / s',()=>economyRate(Math.max(0,sim.deliveredRate()-RETAILERS.reduce((n,d)=>n+net.report(d.id).revenueRate,0)))],
   ['Retail / s',()=>economyRate(RETAILERS.reduce((n,d)=>n+net.report(d.id).revenueRate,0))],
   ['Extra profit / s',()=>economyRate(RETAILERS.reduce((n,d)=>n+net.report(d.id).premiumRate,0))]
  ]);root.append(stats.element);hooks.push(stats.refresh);
  const controls=el('div','crafting-toolbar retail-controls'),priority=el('select'),buffer=input(sim.retail.bufferBaskets,'Retail basket stock buffer',RETAIL.maxBufferBaskets);buffer.min=1;priority.setAttribute('aria-label','Distribution priority');
  for(const [value,label]of [['crafting','Crafting first'],['retail','Retail first'],['wholesale','Stored stock only']]){const o=el('option','',label);o.value=value;priority.append(o);}priority.value=sim.retail.priority;
  priority.addEventListener('change',()=>act(()=>net.setPriority(priority.value)));buffer.addEventListener('change',()=>act(()=>net.setBuffer(Number(buffer.value))));
  const bufferLabel=el('label','','Baskets held per retailer');bufferLabel.append(buffer);
  controls.append(priority,bufferLabel,button('Pause network',()=>{for(const id of Object.keys(sim.retail.businesses))net.setActive(id,false);act(()=>true,'Retail paused. Normal autosell settings apply.');}));root.append(controls,status);
  const protectedItems=Object.entries(sim.retail.reserves);
  if(protectedItems.length){
   const protection=el('details','retail-valuation');protection.append(el('summary','',`Protected materials \u00b7 ${protectedItems.length}`));
   for(const [id,reserve]of protectedItems){
    const row=el('div','crafting-toolbar'),craft=input(reserve.crafting,`${MATERIALS[id].name} saved crafting reserve`),upgrade=input(reserve.upgrades,`${MATERIALS[id].name} saved upgrade reserve`);
    row.append(materialIcon(id),el('strong','',MATERIALS[id].name));
    for(const [label,field]of [['Craft',craft],['Upgrades',upgrade]]){const l=el('label','retail-reserves',label);l.append(field);row.append(l);field.addEventListener('change',()=>act(()=>net.setReserve(id,Number(craft.value),Number(upgrade.value))));}
    row.append(button('Clear protection',()=>act(()=>net.setReserve(id,0,0),'Material protection cleared.')));protection.append(row);
   }
   root.append(protection);
  }
  const select=el('select');select.setAttribute('aria-label','Retail business');
  for(const d of RETAILERS){const o=el('option','',`${d.name} \u00d7${d.multiplier}${!sim.retail.businesses[d.id]&&net.requirements(d.id).length?' \u00b7 Locked':''}`);o.value=d.id;select.append(o);}select.value=selected;select.addEventListener('change',()=>{selected=select.value;render();});root.append(select);
  const d=RETAILER_BY_ID[selected],b=sim.retail.businesses[selected],q=net.offer(selected),card=el('article','retail-business'),heading=el('header','retail-heading'),identity=el('div'),badge=el('strong','retail-multiplier',`\u00d7${d.multiplier}`),live=el('strong','retail-state');
  identity.append(el('h3','',d.name),el('small','',d.theme));heading.append(identity,badge,live);card.append(heading);root.append(card);
  const metrics=createWorkshopStats([
   ['Baskets / min',()=>`${count(net.report(selected).basketsPerMinute)} / ${count(net.offer(selected).capacity)}`],
   ['Retail revenue',()=>economyRate(net.report(selected).revenueRate)],
   ['Above wholesale',()=>economyRate(net.report(selected).premiumRate)]
  ]);card.append(metrics.element);hooks.push(metrics.refresh);
  const bottleneck=el('p','retail-bottleneck'),totals=el('small','retail-totals');card.append(bottleneck,totals);
  hooks.push(()=>{const report=net.report(selected);live.textContent=b?(b.active?'Operating':'Paused'):'Not opened';bottleneck.textContent=report.bottleneck;totals.textContent=`${count(report.stats.baskets)} baskets sold \u00b7 ${economyMoney(report.stats.revenue)} retail revenue \u00b7 +${economyMoney(report.stats.premium)} above wholesale \u00b7 ${economyMoney(report.stats.spent)} invested`;});
  const assortment=el('div','retail-assortment');card.append(assortment);
  const assignments=b?.assignments??q.assignments;
  d.slots.forEach((slot,index)=>{
   const id=assignments[index],row=el('section','retail-supply'),picker=el('select'),supply=el('p','retail-supply-info'),title=el('strong','',`${slot.quantity} \u00d7 ${slot.label}`),icon=id?materialIcon(id):el('span','material-art','?');
   picker.setAttribute('aria-label',`${d.name}: ${slot.label}`);const empty=el('option','','Choose product');empty.value='';picker.append(empty);
   for(const r of net.eligible(slot).sort((a,b)=>(b.unlockLevel??b.level)-(a.unlockLevel??a.level))){const o=el('option','',r.name);o.value=r.id;picker.append(o);}picker.value=id??'';picker.disabled=!b;
   picker.addEventListener('change',()=>{const next=[...b.assignments];next[index]=picker.value||null;act(()=>net.configure(selected,next),'Assortment saved.');});
   const identity=el('div','retail-item-heading');identity.append(icon,title);row.append(identity,picker,supply);
   if(id){
    const material=MATERIALS[id],source=RAW_MATERIALS[id]?.planetId??material.planetId??'venus',buttons=el('div','crafting-toolbar');
    if(RAW_MATERIALS[id]){
     buttons.append(button(`Produce on ${planetById[source].name}`,()=>act(()=>sim.workshop.selectProduct(source,id),'Production set to this product.')));
     if(sim.workshop.canSplit(source))buttons.append(button('Split production',()=>onExports(source)));
    }else buttons.append(button('Craft & repeat',()=>onManufacturing(source)));
    row.append(buttons);
    const protectedStock=sim.retail.reserves[id]??{crafting:0,upgrades:0},craft=input(protectedStock.crafting,`${material.name} crafting reserve`),upgrade=input(protectedStock.upgrades,`${material.name} upgrade reserve`),reserves=el('div','retail-reserves');
    for(const [label,field]of [['Craft reserve',craft],['Upgrade reserve',upgrade]]){const l=el('label','',label);l.append(field);reserves.append(l);field.disabled=!b;field.addEventListener('change',()=>act(()=>net.setReserve(id,Number(craft.value),Number(upgrade.value))));}
    row.append(reserves);
    hooks.push(()=>{const amount=held(sim.crafting.inventory,id),incoming=RAW_MATERIALS[id]?Math.max(0,sim.workshop.pipeline(id)-amount):0;const unit=amount?(sim.crafting.inventory[id].value/amount):0;
     supply.textContent=`${count(amount)} stored \u00b7 ${count(net.available(id,'retail'))} for retail${incoming?` \u00b7 ${count(incoming)} incoming`:''} \u00b7 ${economyMoney(unit)} wholesale / unit`;
    });
   }else supply.textContent='Discover a matching product.';
   assortment.append(row);
  });
  const actions=el('div','retail-actions'),invest=button('',()=>act(()=>net.buy(selected),b?'Retail capacity expanded.':'Retailer opened. Start when your assortment is ready.'));
  hooks.push(()=>{const offer=net.offer(selected);invest.textContent=offer.max?'MAXED':b?`Expand to ${count(offer.nextCapacity)} baskets/min \u00b7 ${economyMoney(offer.cost)}`:`Open retailer \u00b7 ${economyMoney(offer.cost)}`;invest.disabled=!offer.canBuy;});actions.append(invest);
  if(b)actions.append(button(b.active?'Pause retailer':'Start retail',()=>act(()=>net.setActive(selected,!b.active),b.active?'Retail paused.':'Retail started.')));
  else if(q.requirements.length)card.append(el('p','material-missing',q.requirements.join(' \u00b7 ')));
  card.append(actions);const valuation=el('details','retail-valuation');valuation.append(el('summary','','Basket value & routing'));
  valuation.append(el('p','',`Sale = consumed wholesale value, plus recipe work allowance, \u00d7${d.multiplier}. Recipe work allowance = ingredient value \u00d7 base recipe seconds / output / ${RETAIL.craftEffortSecondsPerUnit}. Only complete baskets earn money.`),el('p','','Retail holds the configured basket buffer. Extra deliveries follow your autosell settings. Craft and upgrade reserves are shared across retailers and protected from other uses.'));card.append(valuation);
  refresh(false);
 }
 const structure=()=>JSON.stringify([net.unlocked,selected,sim.discoveries.length,sim.crafting.researched,sim.retail.made,sim.retail.businesses[selected]?.tier,RETAILERS.map(d=>net.requirements(d.id).join('|')),sim.retail.priority]);
 function refresh(check=true){const editing=root.contains(document.activeElement)&&['INPUT','SELECT'].includes(document.activeElement?.tagName);if(check&&signature!==structure()&&!editing){render();return;}hooks.forEach(fn=>fn());}
 render();return {refresh,destroy:()=>root.remove()};
}
