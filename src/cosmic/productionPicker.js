import {RAW_MATERIALS} from './craftingRecipes.js';
import {materialIcon} from './materialArt.js';
import {CRAFTING} from './craftingConfig.js';
const node=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
export function createProductionPicker(host,simulation,{planetId,onSelect,onAllocations}){
 const root=node('div','crafting-panel production-picker'),workshop=simulation.workshop;host.append(root);
 root.append(node('p','crafting-summary',workshop.state.unlocked?'Select a discovered product to give it 100% of the planet production capacity. Inventory and autosell settings stay as configured in Exports.':`Production switching unlocks at Verdara level ${CRAFTING.unlockLevel}.`));
 const controls=node('div','crafting-toolbar'),latest=node('button','','Follow newest discoveries'),split=node('button','','Split production / Exports'),search=node('input');latest.type=split.type='button';latest.disabled=split.disabled=!workshop.state.unlocked;
 latest.addEventListener('click',()=>{workshop.reset(planetId);onSelect();});split.addEventListener('click',onAllocations);
 search.type='search';search.placeholder='Search discovered products';search.setAttribute('aria-label','Search production choices');controls.append(latest,split,search);root.append(controls);
 const grid=node('div','production-choices'),entries=[];root.append(grid);const shares=workshop.allocation(planetId);
 for(const product of Object.values(RAW_MATERIALS).filter(p=>p.planetId===planetId&&workshop.known(p.id))){
  const choice=node('button','production-choice');choice.type='button';choice.dataset.productionProduct=product.id;choice.disabled=!workshop.state.unlocked;choice.setAttribute('aria-pressed',String(shares[product.id]===100));
  choice.append(materialIcon(product.id),node('strong','',product.name),node('small','',shares[product.id]?`${shares[product.id]}% producing`:'Select to produce'));
  choice.addEventListener('click',()=>{if(workshop.selectProduct(planetId,product.id))onSelect();});grid.append(choice);entries.push({choice,product});
 }
 search.addEventListener('input',()=>{const q=search.value.toLowerCase();for(const {choice,product}of entries)choice.hidden=!product.name.toLowerCase().includes(q);});
 return {refresh:()=>{},destroy:()=>root.remove()};
}
