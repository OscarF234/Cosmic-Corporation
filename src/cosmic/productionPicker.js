import {RAW_MATERIALS} from './craftingRecipes.js';
import {materialIcon} from './materialArt.js';
import {CRAFTING} from './craftingConfig.js';
import {createFeatureLock} from './featureLock.js';
const node=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
export function createProductionPicker(host,simulation,{planetId,onSelect,onAllocations}){
 const root=node('div','crafting-panel production-picker'),workshop=simulation.workshop;host.append(root);
 if(!workshop.state.unlocked){root.append(createFeatureLock(`Verdara \u00b7 Level ${CRAFTING.unlockLevel}`));return {refresh:()=>{},destroy:()=>root.remove()};}
 const controls=node('div','crafting-toolbar'),latest=node('button','','Follow newest discoveries'),split=node('button','','Split production / Exports'),search=node('input');latest.type=split.type='button';latest.disabled=!workshop.state.unlocked;split.hidden=!workshop.canSplit(planetId);
 latest.addEventListener('click',()=>{workshop.reset(planetId);onSelect();});split.addEventListener('click',onAllocations);
 search.type='search';search.placeholder='Search discovered products';search.setAttribute('aria-label','Search production choices');controls.append(latest,split,search);root.append(controls);if(!workshop.canSplit(planetId))root.append(node('p','crafting-summary',`Split production \u00b7 Level ${CRAFTING.splitProductionLevel.toLocaleString('en-US')}`));
 const grid=node('div','production-choices'),entries=[];root.append(grid);const shares=workshop.allocation(planetId);
 for(const product of Object.values(RAW_MATERIALS).filter(p=>p.planetId===planetId&&workshop.known(p.id))){
  const choice=node('button','production-choice');choice.type='button';choice.dataset.productionProduct=product.id;choice.disabled=!workshop.state.unlocked;choice.setAttribute('aria-pressed',String(shares[product.id]===100));
  choice.append(materialIcon(product.id),node('strong','',product.name),node('small','',shares[product.id]?`${shares[product.id]}% producing`:''));
  choice.addEventListener('click',()=>{if(workshop.selectProduct(planetId,product.id))onSelect();});grid.append(choice);entries.push({choice,product});
 }
 search.addEventListener('input',()=>{const q=search.value.toLowerCase();for(const {choice,product}of entries)choice.hidden=!product.name.toLowerCase().includes(q);});
 return {refresh:()=>{},destroy:()=>root.remove()};
}
