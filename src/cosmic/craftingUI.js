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
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const button=(text,fn)=>{const b=el('button','',text);b.type='button';b.addEventListener('click',fn);return b;};
const number=(value,label,max=C.maximumInventory)=>{const i=el('input');i.type='number';i.min=0;i.max=max;i.step=1;i.value=value;i.setAttribute('aria-label',label);return i;};
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
export function createCraftingUI(host,simulation,{tab='manufacturing',planetId='venus',onChange=()=>{},onResearch=()=>{}}={}){
 const workshop=simulation.workshop,state=()=>simulation.crafting,root=el('div','crafting-panel'),nav=el('nav','crafting-nav'),status=el('p','crafting-status'),content=el('div');host.append(root);root.append(nav,status,content);
 status.setAttribute('role','status');let selectedWorld=planetById[planetId]&&simulation.planets[planetId].owned?planetId:C.planet,query='',page=0,craftPage='craft',hooks=[],signature='';
 const act=(fn,message='Saved.')=>{if(fn()===false){status.textContent='Insufficient resources or production capacity.';return;}status.textContent=message;onChange();render();};
 nav.append(button('Inventory',()=>{tab='inventory';page=0;host.scrollTop=0;render();}),button('Exports',()=>{tab='exports';page=0;host.scrollTop=0;render();}),button('Manufacturing',()=>{tab='manufacturing';host.scrollTop=0;render();}),button('Retail',()=>{tab='retail';host.scrollTop=0;render();}));
 function policyControls(id){const p=workshop.policy(id),row=el('div','crafting-policy'),mode=el('select'),target=number(p.target,`${MATERIALS[id].name} stock target`);
  for(const [value,label] of [['sell','Autosell'],['store','Reserve in inventory'],['excess','Keep target, sell excess']]){const o=el('option','',label);o.value=value;mode.append(o);}mode.value=p.mode;mode.setAttribute('aria-label',`${MATERIALS[id].name} autosell`);
  mode.addEventListener('change',()=>act(()=>workshop.setPolicy(id,mode.value,Number(target.value))));target.addEventListener('change',()=>act(()=>workshop.setPolicy(id,mode.value,Number(target.value))));
  const sell=button('Sell stored excess',()=>{act(()=>workshop.sell(id,workshop.sellable(id)),'Inventory sold.');});
  hooks.push(()=>sell.disabled=workshop.sellable(id)<=0);row.append(mode,el('label','','Stock target'),target,sell);return row;
 }
 function bands(){const section=el('section','crafting-bands'),level=simulation.planets[selectedWorld].departments[planetById[selectedWorld].department].value,current=workshop.band(level+1,selectedWorld),next=workshop.upcoming(level,selectedWorld),worlds=el('select');
  for(const p of planets.filter(p=>simulation.planets[p.id].owned)){const o=el('option','',p.name);o.value=p.id;worlds.append(o);}worlds.value=selectedWorld;worlds.setAttribute('aria-label','Material requirements planet');worlds.addEventListener('change',()=>{selectedWorld=worlds.value;render();});
  const heading=el('div','crafting-toolbar');heading.append(el('h3','','Product Level materials'),worlds);section.append(heading);
  for(const [label,band] of [['Current',current],['Upcoming',next]]){if(!band){section.append(el('p','',label==='Current'?`Cash only \u00b7 through Level ${C.unlockLevel}`:'Final material stage'));continue;}
   const row=el('div','crafting-band');row.append(el('strong','',`${label}: levels ${band.from}-${band.to}`));for(const i of band.materials){const line=el('div','material-row');line.append(art(i.id),el('span','',`${MATERIALS[i.id].name} - ${i.quantity} per level`));row.append(line);}section.append(row);}content.append(section);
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
  content.append(button('Research',onResearch));bands();craftRecipes();
 }
 function craftQueue(){
  const queue=el('section','crafting-queue');queue.append(el('h3','','Craft Queue'));
  for(const job of state().queue){
   const row=el('article','crafting-job'),r=RECIPES[job.recipe],detail=el('p'),bar=el('progress'),heading=el('div','crafting-job-heading'),title=el('strong'),running=job.status==='running';
   bar.max=1;bar.setAttribute('aria-label',`${r.name} next batch progress`);row.dataset.craftJob=job.id;row.dataset.status=job.status;heading.append(title);row.append(heading,bar,detail);
   hooks.push(()=>{
    const output=job.recipeSnapshot?.output??r.output;
    title.textContent=`${r.name} \u00b7 ${job.batches} ${job.batches===1?'batch':'batches'} left / ${job.batches*output} materials`;
    const seconds=job.secondsPerBatch;
    bar.value=running?Math.max(0,Math.min(1,(simulation.elapsed+simulation.fraction-job.startedAt)/seconds)):0;
    detail.textContent=running?`Next ${output} in ${formatIdleTime(Math.max(0,job.startedAt+seconds-simulation.elapsed))} \u00b7 ${formatIdleTime(Math.max(0,job.endsAt-simulation.elapsed))} total remaining`
     :`Waiting: ${workshop.requirements(job.recipe,job.batches).filter(i=>i.missing>0).map(i=>`${count(i.missing)} ${i.name}`).join(', ')||'workshop busy'}`;
   });
   const cancel=button(running?'Cancel active craft':'Cancel queued craft',()=>act(()=>workshop.cancel(job.id),'Cancelled. Unused ingredients returned.'));
   cancel.title='Cancel unfinished batches and return their ingredients. Finished items are kept. Stops automatic repeat for this recipe.';
   cancel.setAttribute('aria-label',`Cancel ${running?'active':'queued'} craft: ${r.name}`);heading.append(cancel);queue.append(row);
  }
  if(!state().queue.length){queue.append(el('p','','No crafts queued.'),button('Choose a recipe',()=>{craftPage='craft';host.scrollTop=0;render();}));}content.append(queue);
 }
 function craftRecipes(){
  const grid=el('div','crafting-recipes');content.append(grid);
  const localRecipes=CRAFTING_RECIPES.filter(r=>(r.planetId??C.planet)===selectedWorld);
  for(const r of localRecipes.filter(r=>workshop.accessible(r.id))){
   const card=el('article','crafting-recipe');card.dataset.recipe=r.id;
   const title=el('header','recipe-heading'),identity=el('div'),stock=el('small','recipe-stock'),batch=number(10,`${r.name} batches`,C.maxBatch),ingredients=el('ul','recipe-ingredients'),time=el('div','recipe-timing'),batchTime=el('strong'),total=el('small'),actions=el('div','recipe-actions');batch.min=1;
   identity.append(el('h3','',r.name),stock);title.append(art(r.id),identity);title.title=r.purpose;
   const ingredientHeading=el('div','recipe-ingredient-heading'),ingredientLabel=el('strong','','Ingredients');ingredientHeading.append(ingredientLabel,el('small','','Have / Need'));
   card.append(title,ingredientHeading,ingredients,time);
   const views=r.ingredients.map(i=>{const material=MATERIALS[i.id],row=el('li','recipe-ingredient'),name=el('span','',material.name),amount=el('strong');row.title=RAW_MATERIALS[i.id]?`${planetById[material.planetId].name} \u00b7 Level ${material.unlockLevel}`:`${planetById[material.planetId??C.planet].name} \u00b7 ${material.name} recipe`;row.append(art(i.id),name,amount);ingredients.append(row);return {row,amount};});
   time.append(batchTime,total);
   const refresh=()=>{
    const n=Math.min(C.maxBatch,Math.max(1,Math.floor(Number(batch.value)||1)));
    stock.textContent=`${count(held(state().inventory,r.id))} owned · ${r.output} / batch`;ingredientLabel.textContent=`Ingredients · ${n} ${n===1?'batch':'batches'}`;
    workshop.requirements(r.id,n).forEach((i,index)=>{views[index].row.classList.toggle('material-missing',!!i.missing);views[index].row.classList.toggle('material-ready',!i.missing);views[index].amount.textContent=`${count(i.held)} / ${count(i.quantity)}`;});
    batchTime.textContent=`${workshop.seconds(r.id)}s / batch`;total.textContent=`${formatIdleTime(workshop.seconds(r.id)*n)} total → ${count(n*r.output)} items`;
   };hooks.push(refresh);batch.addEventListener('input',refresh);
   const batchLabel=el('label','','Batches');batchLabel.append(batch);actions.append(batchLabel,button('Queue craft',()=>act(()=>workshop.enqueue(r.id,Number(batch.value)),'Craft queued.')));card.append(actions);
   const quick=el('div','recipe-quick');for(const n of [1,10,100]){const craft=button(`Craft ${n}`,()=>act(()=>workshop.enqueue(r.id,n),`${n} batches queued.`));craft.setAttribute('aria-label',`Craft ${n} ${r.name} ${n===1?'batch':'batches'}`);quick.append(craft);}card.append(quick);
   const advanced=el('details','recipe-advanced'),repeat=el('div','crafting-toolbar'),target=number(state().targets[r.id]??80,`${r.name} repeat stock target`);
   advanced.append(el('summary','','Repeat & selling'));
   repeat.append(el('label','','Keep stock'),target,button('Maintain target',()=>act(()=>workshop.setTarget(r.id,Number(target.value)),'Stock target saved.')),button('Stop repeat',()=>act(()=>workshop.setTarget(r.id,0))));advanced.append(repeat,policyControls(r.id));card.append(advanced);grid.append(card);
  }
  const upcoming=localRecipes.filter(r=>!workshop.accessible(r.id)).sort((a,b)=>a.level-b.level)[0];
  if(upcoming){
   const level=simulation.planets[selectedWorld].departments[planetById[selectedWorld].department].value;
   const locked=upcoming.ingredients.filter(i=>!workshop.accessible(i.id)).map(i=>{
    const material=MATERIALS[i.id];return `${material.name} (${planetById[material.planetId??C.planet].name})`;
   });
   const requirements=[level<upcoming.level?`${planetById[selectedWorld].name} Level ${upcoming.level}`:'',!workshop.recipeUnlocked(upcoming.id)?'Research required':'',locked.length?locked.join(', '):''].filter(Boolean);
   content.append(el('p','crafting-summary',`Next recipe: ${upcoming.name} \u00b7 ${requirements.join(' \u00b7 ')}`));
  }
 }
 const structure=()=>JSON.stringify([state().unlocked,state().researched,tab,craftPage,simulation.discoveries.length,CRAFTING_RECIPES.filter(r=>workshop.accessible(r.id)).length,tab==='manufacturing'&&craftPage==='queue'?state().queue.map(j=>[j.id,j.status]):null,workshop.band(simulation.planets[selectedWorld].departments[planetById[selectedWorld].department].value+1,selectedWorld)?.from,workshop.canSplit(selectedWorld)]);
 function render(){const top=host.scrollTop;hooks=[];content.replaceChildren();signature=structure();if(tab==='retail'){const view=createRetailUI(content,simulation,{onChange,onManufacturing:world=>{selectedWorld=world;tab='manufacturing';craftPage='craft';render();},onExports:world=>{selectedWorld=world;tab='exports';render();}});hooks.push(view.refresh);}else if(tab==='exports')exports();else if(!state().unlocked){content.append(createFeatureLock(`Verdara \u00b7 Level ${C.unlockLevel}`));}else if(tab==='inventory'){const inventory=createInventoryUI(content,simulation,{onChange});hooks.push(inventory.refresh);}else manufacturing();host.scrollTop=top;refresh();}
 function refresh(){const editing=content.contains(document.activeElement)&&['INPUT','SELECT'].includes(document.activeElement?.tagName);if(signature!==structure()&&!editing){render();return;}hooks.forEach(fn=>fn());}
 render();return {refresh,destroy:()=>root.remove()};
}
