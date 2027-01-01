import {createRetailUI} from './retailUI.js';
import {createInventoryUI} from './inventoryUI.js';
import {planets,planetById} from './data.js';
import {CRAFTING as C} from './craftingConfig.js';
import {MATERIALS,RAW_MATERIALS,CRAFTING_RECIPES,CRAFTING_RECIPE_BY_ID as RECIPES} from './craftingRecipes.js';
import {inventoryAmount as held} from './craftingInventory.js';
import {materialIcon as art} from './materialArt.js';
import {economyRate} from './economyFormat.js';
import {formatIdleTime} from './offlineEarnings.js';
import {createWorkshopStats} from './workshopStats.js';
import {createFeatureLock} from './featureLock.js';
import {createCraftQueueCard} from './craftQueueCard.js';
import {recipeUseLabel} from './recipeUses.js';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const button=(text,fn)=>{const b=el('button','',text);b.type='button';b.addEventListener('click',fn);return b;};
const number=(value,label,max=C.maximumInventory)=>{const i=el('input');i.type='number';i.min=0;i.max=max;i.step=1;i.value=value;i.setAttribute('aria-label',label);return i;};
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
export function createCraftingUI(host,simulation,{tab='manufacturing',planetId='venus',onChange=()=>{},onResearch=()=>{},onPageChange=()=>{},focusMaterial=null,focusRecipe=null,suggestedBatches=1,craftPage:initialPage='craft'}={}){
 const workshop=simulation.workshop,state=()=>simulation.crafting,root=el('div','crafting-panel'),status=el('p','crafting-status'),content=el('div');host.append(root);root.append(status,content);
 status.setAttribute('role','status');status.hidden=true;let selectedWorld=planetById[planetId]&&simulation.planets[planetId].owned?planetId:C.planet,recipeQuery=RECIPES[focusRecipe]?.name??'',query='',page=0,craftPage=initialPage,hooks=[],signature='';
 const act=(fn,message='Saved.')=>{status.hidden=false;if(fn()===false){status.textContent='Insufficient resources or production capacity.';return;}status.textContent=message;onChange();render();};
 function policyControls(id){const p=workshop.policy(id),row=el('div','crafting-policy'),mode=el('select'),target=number(p.target,`${MATERIALS[id].name} stock target`);
  for(const [value,label] of [['sell','Autosell'],['store','Reserve in inventory'],['excess','Keep target, sell excess']]){const o=el('option','',label);o.value=value;mode.append(o);}mode.value=p.mode;mode.setAttribute('aria-label',`${MATERIALS[id].name} autosell`);
  mode.addEventListener('change',()=>act(()=>workshop.setPolicy(id,mode.value,Number(target.value))));target.addEventListener('change',()=>act(()=>workshop.setPolicy(id,mode.value,Number(target.value))));
  const sell=button('Sell stored excess',()=>{act(()=>workshop.sell(id,workshop.sellable(id)),'Inventory sold.');});
  hooks.push(()=>sell.disabled=workshop.sellable(id)<=0);row.append(mode,el('label','','Stock target'),target,sell);return row;
 }
 function exports(){const canSplit=workshop.canSplit(selectedWorld),controls=el('div','crafting-toolbar'),worlds=el('select'),search=el('input');
  for(const p of planets.filter(p=>simulation.planets[p.id].owned)){const o=el('option','',p.name);o.value=p.id;worlds.append(o);}worlds.value=selectedWorld;worlds.setAttribute('aria-label','Production planet');worlds.addEventListener('change',()=>{selectedWorld=worlds.value;page=0;render();});
  if(!canSplit){controls.append(worlds);content.append(controls,createFeatureLock(`${planetById[selectedWorld].name} \u00b7 Level ${C.splitProductionLevel.toLocaleString('en-US')}${!state().unlocked&&selectedWorld!==C.planet?` \u00b7 Verdara Level ${C.unlockLevel}`:''}`));return;}
  search.type='search';search.placeholder='Search discovered products';search.value=query;search.setAttribute('aria-label','Search production products');search.addEventListener('input',()=>{query=search.value;page=0;render();content.querySelector('input[type=search]')?.focus();});
  controls.append(worlds,search,button('Save allocations',()=>act(()=>workshop.saveProfile(selectedWorld),'Allocations saved.')),button('Restore allocations',()=>act(()=>workshop.restoreProfile(selectedWorld),'Saved allocations restored.')),button('Reset to normal sales',()=>act(()=>{workshop.reset(selectedWorld);const newest=Object.keys(workshop.allocation(selectedWorld))[0];workshop.setPolicy(newest,'sell');return true;},'Newest product production and normal sales restored.')));content.append(controls);for(const b of controls.querySelectorAll('button'))if(b.textContent==='Save allocations'||b.textContent==='Restore allocations')b.hidden=!canSplit;if(!canSplit)content.append(el('p','crafting-summary',`Split production \u00b7 Level ${C.splitProductionLevel.toLocaleString('en-US')}`));
  const stats=createWorkshopStats([
   ['Production / min',()=>count(simulation.rate(selectedWorld,planetById[selectedWorld].department)*60)],
   ['Autosell potential',()=>economyRate(simulation.report(selectedWorld).projected)],
   ['Actual revenue',()=>economyRate(simulation.report(selectedWorld).deliveredRate)]
  ]);hooks.push(stats.refresh);content.append(stats.element);
  const entries=Object.values(RAW_MATERIALS).filter(r=>r.planetId===selectedWorld&&workshop.known(r.id)&&r.name.toLowerCase().includes(query.toLowerCase())),grid=el('div','crafting-exports'),inputs=new Map(),max=Math.max(1,Math.ceil(entries.length/12));page=Math.min(page,max-1);
  for(const r of entries.slice(page*12,page*12+12)){const card=el('article','crafting-export'),heading=el('div','material-row'),allocation=number(state().allocations[selectedWorld]?.[r.id]??0,`${r.name} production percent`,100),inventory=el('p');inputs.set(r.id,allocation);heading.append(art(r.id),el('strong','',r.name));card.append(heading);if(canSplit)card.append(el('label','','Production %'),allocation);card.append(inventory);hooks.push(()=>{const share=workshop.allocation(selectedWorld)[r.id]??0;inventory.textContent=`${count(held(state().inventory,r.id))} at Earth - ${count(workshop.pipeline(r.id)-held(state().inventory,r.id))} waiting / incoming - ${count(simulation.rate(selectedWorld,r.department)*share/100*60)} / min produced`;});card.append(policyControls(r.id));grid.append(card);}
  const apply=button('Apply production allocation',()=>act(()=>{const shares={...state().allocations[selectedWorld]};for(const [id,input] of inputs)shares[id]=Number(input.value);return workshop.setAllocations(selectedWorld,shares);},'Allocation saved.'));apply.hidden=!canSplit;content.append(grid,apply);
  const pagination=el('div','crafting-toolbar'),previous=button('Previous',()=>{page--;render();}),next=button('Next',()=>{page++;render();});previous.disabled=page===0;next.disabled=page>=max-1;pagination.append(previous,el('span','',`${page+1} / ${max}`),next);content.append(pagination);
 }
 function manufacturing(){
  const pages=el('nav','crafting-subnav');pages.setAttribute('aria-label','Crafting pages');
  for(const [id,label] of [['craft','Craft'],['queue','Craft Queue']]){
   const tabButton=button(label,()=>{craftPage=id;host.scrollTop=0;render();content.querySelector(`[data-craft-page="${id}"]`)?.focus();});
   tabButton.dataset.craftPage=id;tabButton.classList.toggle('active',craftPage===id);tabButton.setAttribute('aria-pressed',String(craftPage===id));
   if(id==='queue'){const count=el('span','craft-queue-count');tabButton.append(count);hooks.push(()=>{count.textContent=state().queue.length;tabButton.setAttribute('aria-label',`Craft Queue, ${state().queue.length} jobs`);});}
   pages.append(tabButton);
  }
  content.append(pages);
  const stats=createWorkshopStats([['Stations',()=>`${workshop.slots} / 4`],['Crafting speed',()=>`${workshop.bonuses.speed.toFixed(2)}\u00d7`]]);hooks.push(stats.refresh);content.append(stats.element);
  if(craftPage==='queue'){craftQueue();return;}
  craftRecipes();
 }
 function craftQueue(){
  const queue=el('section','crafting-queue crafting-recipes');
  for(const job of state().queue){
   const card=createCraftQueueCard(simulation,job,{onCancel:id=>act(()=>workshop.cancel(id),'Cancelled. Unused ingredients returned.')});
   hooks.push(card.refresh);queue.append(card.element);
  }
  if(!state().queue.length){queue.append(el('p','','No crafts queued.'),button('Choose a recipe',()=>{craftPage='craft';host.scrollTop=0;render();}));}content.append(queue);
 }
 function craftRecipes(){
  const controls=el('div','crafting-toolbar recipe-search-bar'),search=el('input','crafting-recipe-search');search.type='search';search.placeholder='Search recipes';search.setAttribute('aria-label','Search recipes');search.value=recipeQuery;
  search.addEventListener('input',()=>{const cursor=search.selectionStart;recipeQuery=search.value;render();const input=content.querySelector('.crafting-recipe-search');input?.focus();if(cursor!==null)input?.setSelectionRange?.(cursor,cursor);});controls.append(search);
  const grid=el('div','crafting-recipes');content.append(controls,grid);
  const recipes=CRAFTING_RECIPES.filter(r=>workshop.accessible(r.id)&&r.name.toLowerCase().includes(recipeQuery.trim().toLowerCase()));
  for(const r of recipes){
   const card=el('article','crafting-recipe');card.dataset.recipe=r.id;
   const title=el('header','recipe-heading'),identity=el('div'),stock=el('small','recipe-stock'),batch=number(r.id===focusRecipe?Math.max(1,suggestedBatches):1,`${r.name} quantity`,C.maxBatch),ingredients=el('ul','recipe-ingredients'),time=el('div','recipe-timing'),batchTime=el('strong'),total=el('small'),actions=el('div','recipe-actions'),craft=button('Craft',()=>act(()=>workshop.enqueue(r.id,Number(batch.value)),'Craft queued.'));batch.min=1;
   identity.append(el('h3','',r.name),stock);title.append(art(r.id),identity);title.title=r.purpose;
   const ingredientHeading=el('div','recipe-ingredient-heading'),ingredientLabel=el('strong','','Ingredients');ingredientHeading.append(ingredientLabel,el('small','','Have / Need'));
   card.append(title,ingredientHeading,ingredients,time);
   const views=r.ingredients.map(i=>{const material=MATERIALS[i.id],row=el('li','recipe-ingredient'),name=el('span','',material.name),amount=el('strong');row.title=RAW_MATERIALS[i.id]?`${planetById[material.planetId].name} \u00b7 Level ${material.unlockLevel}`:`${planetById[material.planetId??C.planet].name} \u00b7 ${material.name} recipe`;row.append(art(i.id),name,amount);ingredients.append(row);return {row,amount};});
   time.append(batchTime,total);
   const refresh=()=>{
    const n=Math.min(C.maxBatch,Math.max(1,Math.floor(Number(batch.value)||1)));
    stock.textContent=`${count(held(state().inventory,r.id))} stored · ${recipeUseLabel(r.id)}`;ingredientLabel.textContent='Ingredients';
    workshop.requirements(r.id,n).forEach((i,index)=>{views[index].row.classList.toggle('material-missing',!!i.missing);views[index].row.classList.toggle('material-ready',!i.missing);views[index].amount.textContent=`${count(i.held)} / ${count(i.quantity)}`;});
    batchTime.textContent=`${formatIdleTime(workshop.seconds(r.id)*n)}`;total.textContent=`${count(n*r.output)} items`;
    const valid=Number.isSafeInteger(Number(batch.value))&&Number(batch.value)>=1&&Number(batch.value)<=C.maxBatch;
    craft.disabled=!valid||!workshop.canConsume(r.ingredients.map(i=>({...i,quantity:i.quantity*n})),'crafting');
    craft.title=!valid?`Enter 1–${C.maxBatch} crafts`:craft.disabled?'Collect the required ingredients first':'';
   };hooks.push(refresh);batch.addEventListener('input',refresh);
   const batchLabel=el('label','','Crafts');batchLabel.append(batch);actions.append(batchLabel,craft);card.append(actions);grid.append(card);
  }
  if(!recipes.length)grid.append(el('p','recipe-empty',recipeQuery?'No matching recipes.':'Unlock recipes in Research.'));
 }
 const structure=()=>JSON.stringify([state().unlocked,state().researched,tab,craftPage,planets.filter(p=>simulation.planets[p.id].owned).map(p=>p.id),simulation.discoveries.length,CRAFTING_RECIPES.filter(r=>workshop.accessible(r.id)).length,tab==='manufacturing'&&craftPage==='queue'?state().queue.map(j=>[j.id,j.status]):null,workshop.band(simulation.planets[selectedWorld].departments[planetById[selectedWorld].department].value+1,selectedWorld)?.from,workshop.canSplit(selectedWorld)]);
 function render(){const top=host.scrollTop;hooks=[];content.replaceChildren();signature=structure();onPageChange(tab);if(tab==='retail'){const view=createRetailUI(content,simulation,{onChange,onManufacturing:world=>{selectedWorld=world;recipeQuery='';tab='manufacturing';craftPage='craft';render();},onExports:world=>{selectedWorld=world;tab='exports';render();}});hooks.push(view.refresh);}else if(tab==='exports')exports();else if(!state().unlocked){content.append(createFeatureLock(`Verdara \u00b7 Level ${C.unlockLevel}`));}else if(tab==='inventory'){const inventory=createInventoryUI(content,simulation,{onChange,focusMaterial,showTitle:false});hooks.push(inventory.refresh);}else manufacturing();host.scrollTop=top;refresh();}
 function refresh(){const editing=content.contains(document.activeElement)&&['INPUT','SELECT'].includes(document.activeElement?.tagName);if(signature!==structure()&&!editing){render();return;}hooks.forEach(fn=>fn());}
 render();return {refresh,destroy:()=>root.remove()};
}
