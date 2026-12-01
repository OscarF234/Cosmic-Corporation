import {createInventoryUI} from './inventoryUI.js';
import {planets,planetById} from './data.js';
import {CRAFTING as C} from './craftingConfig.js';
import {MATERIALS,RAW_MATERIALS,CRAFTING_RECIPES,CRAFTING_RECIPE_BY_ID as RECIPES} from './craftingRecipes.js';
import {inventoryAmount as held} from './craftingInventory.js';
import {materialIcon as art} from './materialArt.js';
import {economyRate} from './economyFormat.js';
import {formatIdleTime} from './offlineEarnings.js';
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const button=(text,fn)=>{const b=el('button','',text);b.type='button';b.addEventListener('click',fn);return b;};
const number=(value,label,max=C.maximumInventory)=>{const i=el('input');i.type='number';i.min=0;i.max=max;i.step=1;i.value=value;i.setAttribute('aria-label',label);return i;};
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
export function createCraftingUI(host,simulation,{tab='manufacturing',planetId='venus',onChange=()=>{},onResearch=()=>{}}={}){
 const workshop=simulation.workshop,state=()=>simulation.crafting,root=el('div','crafting-panel'),nav=el('nav','crafting-nav'),status=el('p','crafting-status'),content=el('div');host.append(root);root.append(nav,status,content);
 status.setAttribute('role','status');let selectedWorld=planetById[planetId]&&simulation.planets[planetId].owned?planetId:C.planet,query='',page=0,hooks=[],signature='';
 const act=(fn,message='Saved.')=>{if(fn()===false){status.textContent='Check the highlighted requirements and available production capacity.';return;}status.textContent=message;onChange();render();};
 nav.append(button('Inventory',()=>{tab='inventory';page=0;host.scrollTop=0;render();}),button('Exports',()=>{tab='exports';page=0;host.scrollTop=0;render();}),button('Manufacturing',()=>{tab='manufacturing';host.scrollTop=0;render();}));
 function policyControls(id){const p=workshop.policy(id),row=el('div','crafting-policy'),mode=el('select'),target=number(p.target,`${MATERIALS[id].name} stock target`);
  for(const [value,label] of [['sell','Autosell'],['store','Reserve in inventory'],['excess','Keep target, sell excess']]){const o=el('option','',label);o.value=value;mode.append(o);}mode.value=p.mode;mode.setAttribute('aria-label',`${MATERIALS[id].name} autosell`);
  mode.addEventListener('change',()=>act(()=>workshop.setPolicy(id,mode.value,Number(target.value))));target.addEventListener('change',()=>act(()=>workshop.setPolicy(id,mode.value,Number(target.value))));
  const sell=button('Sell stored excess',()=>{const reserve=workshop.policy(id).mode==='excess'?workshop.policy(id).target:0;act(()=>workshop.sell(id,Math.max(0,held(state().inventory,id)-reserve)),'Inventory sold at its stored value.');});
  hooks.push(()=>sell.disabled=held(state().inventory,id)<=(workshop.policy(id).mode==='excess'?workshop.policy(id).target:0));row.append(mode,el('label','','Stock target'),target,sell);return row;
 }
 function bands(){const section=el('section','crafting-bands'),level=simulation.planets[selectedWorld].departments[planetById[selectedWorld].department].value,current=workshop.band(level+1,selectedWorld),next=workshop.upcoming(level,selectedWorld),worlds=el('select');
  for(const p of planets.filter(p=>simulation.planets[p.id].owned)){const o=el('option','',p.name);o.value=p.id;worlds.append(o);}worlds.value=selectedWorld;worlds.setAttribute('aria-label','Material requirements planet');worlds.addEventListener('change',()=>{selectedWorld=worlds.value;render();});
  const heading=el('div','crafting-toolbar');heading.append(el('h3','','Product Level materials'),worlds);section.append(heading);
  if(selectedWorld!==C.planet)section.append(el('p','crafting-summary','These upgrades use this planet’s earlier products. Reserve them in Inventory and assign production in Exports.'));
  for(const [label,band] of [['Current',current],['Upcoming',next]]){if(!band){section.append(el('p','',label==='Current'?'Money only at this level. The material pilot covers levels 501-1000.':'All pilot material bands completed.'));continue;}
   const row=el('div','crafting-band');row.append(el('strong','',`${label}: levels ${band.from}-${band.to}`));for(const i of band.materials){const line=el('div','material-row');line.append(art(i.id),el('span','',`${MATERIALS[i.id].name} - ${i.quantity} per level`));row.append(line);}section.append(row);}content.append(section);
 }
 function exports(){const controls=el('div','crafting-toolbar'),worlds=el('select'),search=el('input');
  for(const p of planets.filter(p=>simulation.planets[p.id].owned)){const o=el('option','',p.name);o.value=p.id;worlds.append(o);}worlds.value=selectedWorld;worlds.setAttribute('aria-label','Production planet');worlds.addEventListener('change',()=>{selectedWorld=worlds.value;page=0;render();});
  search.type='search';search.placeholder='Search discovered products';search.value=query;search.setAttribute('aria-label','Search production products');search.addEventListener('input',()=>{query=search.value;page=0;render();content.querySelector('input[type=search]')?.focus();});
  controls.append(worlds,search,button('Save allocations',()=>act(()=>workshop.saveProfile(selectedWorld),'Allocations saved.')),button('Restore allocations',()=>act(()=>workshop.restoreProfile(selectedWorld),'Saved allocations restored.')),button('Reset to normal sales',()=>act(()=>{workshop.reset(selectedWorld);const newest=Object.keys(workshop.allocation(selectedWorld))[0];workshop.setPolicy(newest,'sell');return true;},'Newest product production and normal sales restored.')));content.append(controls);
  const summary=el('p','crafting-summary');hooks.push(()=>{const used=Object.values(state().allocations[selectedWorld]??{}).reduce((a,b)=>a+b,0),report=simulation.report(selectedWorld),rate=simulation.rate(selectedWorld,planetById[selectedWorld].department);summary.textContent=`${used}% allocated; ${100-used}% defaults to newest product. Production ${count(rate*60)} / min. Expected autosell ${economyRate(report.projected)} (100% newest: ${economyRate(simulation.deliveryUnitValue(selectedWorld,simulation.product(selectedWorld,planetById[selectedWorld].department))*Math.min(rate,simulation.transport(selectedWorld).throughput))}); actual deliveries ${economyRate(report.deliveredRate)}. Stockpiling reduces ordinary cash income.`;});content.append(summary);
  const entries=Object.values(RAW_MATERIALS).filter(r=>r.planetId===selectedWorld&&workshop.known(r.id)&&r.name.toLowerCase().includes(query.toLowerCase())),grid=el('div','crafting-exports'),inputs=new Map(),max=Math.max(1,Math.ceil(entries.length/12));page=Math.min(page,max-1);
  for(const r of entries.slice(page*12,page*12+12)){const card=el('article','crafting-export'),heading=el('div','material-row'),allocation=number(state().allocations[selectedWorld]?.[r.id]??0,`${r.name} production percent`,100),inventory=el('p');inputs.set(r.id,allocation);heading.append(art(r.id),el('strong','',r.name));card.append(heading,el('label','','Production %'),allocation,inventory);hooks.push(()=>{const share=workshop.allocation(selectedWorld)[r.id]??0;inventory.textContent=`${count(held(state().inventory,r.id))} at Earth - ${count(workshop.pipeline(r.id)-held(state().inventory,r.id))} waiting / incoming - ${count(simulation.rate(selectedWorld,r.department)*share/100*60)} / min produced`;});card.append(policyControls(r.id));grid.append(card);}
  content.append(grid,button('Apply production allocation',()=>act(()=>{const shares={...state().allocations[selectedWorld]};for(const [id,input] of inputs)shares[id]=Number(input.value);return workshop.setAllocations(selectedWorld,shares);},'Allocation saved. Unallocated capacity follows the newest discovery.')));
  const pagination=el('div','crafting-toolbar'),previous=button('Previous',()=>{page--;render();}),next=button('Next',()=>{page++;render();});previous.disabled=page===0;next.disabled=page>=max-1;pagination.append(previous,el('span','',`${page+1} / ${max}`),next);content.append(pagination);
 }
 function manufacturing(){content.append(el('p','crafting-summary',`${workshop.slots} / 4 stations · ${workshop.bonuses.speed.toFixed(2)}× crafting speed. Exports bring reserved ingredients to Earth. Times below are per recipe batch; bulk jobs take multiple cycles.`),button('Research recipes, speed & stations',onResearch));bands();const queue=el('section','crafting-queue');queue.append(el('h3','',`Crafting queue · ${state().queue.filter(j=>j.status==='running').length} / ${workshop.slots} stations active`));
  for(const job of state().queue){
   const row=el('article','crafting-job'),r=RECIPES[job.recipe],detail=el('p'),bar=el('progress'),heading=el('div','crafting-job-heading'),title=el('strong'),running=job.status==='running';
   bar.max=1;bar.setAttribute('aria-label',`${r.name} next batch progress`);row.dataset.craftJob=job.id;row.dataset.status=job.status;heading.append(title);row.append(heading,bar,detail);
   hooks.push(()=>{
    title.textContent=`${r.name} ? ${job.batches} ${job.batches===1?'batch':'batches'} left / ${job.batches*r.output} materials`;
    const seconds=job.secondsPerBatch;
    bar.value=running?Math.max(0,Math.min(1,(simulation.elapsed+simulation.fraction-job.startedAt)/seconds)):0;
    detail.textContent=running?`Next ${r.output} in ${formatIdleTime(Math.max(0,job.startedAt+seconds-simulation.elapsed))} ? ${formatIdleTime(Math.max(0,job.endsAt-simulation.elapsed))} total remaining`
     :`Waiting: ${workshop.requirements(job.recipe,job.batches).filter(i=>i.missing>0).map(i=>`${count(i.missing)} ${i.name}`).join(', ')||'workshop busy'}`;
   });
   const cancel=button(running?'Cancel active craft':'Cancel queued craft',()=>act(()=>workshop.cancel(job.id),'Craft cancelled. Unused ingredients returned; finished items kept. Automatic repeat stopped for this recipe.'));
   cancel.title='Cancel unfinished batches and return their ingredients. Finished items are kept. Stops automatic repeat for this recipe.';
   cancel.setAttribute('aria-label',`Cancel ${running?'active':'queued'} craft: ${r.name}`);heading.append(cancel);queue.append(row);
  }
  if(!state().queue.length)queue.append(el('p','','Choose a recipe below. Ingredients are consumed when work starts. Finished materials enter inventory automatically.'));content.append(queue);
  const grid=el('div','crafting-recipes');content.append(grid);
  for(const r of CRAFTING_RECIPES.filter(r=>workshop.accessible(r.id))){
   const card=el('article','crafting-recipe');card.dataset.recipe=r.id;
   const title=el('header','recipe-heading'),identity=el('div'),stock=el('small','recipe-stock'),batch=number(10,`${r.name} batches`,C.maxBatch),ingredients=el('ul','recipe-ingredients'),time=el('div','recipe-timing'),batchTime=el('strong'),total=el('small'),actions=el('div','recipe-actions');batch.min=1;
   identity.append(el('h3','',r.name),stock);title.append(art(r.id),identity);title.title=r.purpose;
   const ingredientHeading=el('div','recipe-ingredient-heading'),ingredientLabel=el('strong','','Ingredients');ingredientHeading.append(ingredientLabel,el('small','','Have / Need'));
   card.append(title,ingredientHeading,ingredients,time);
   const views=r.ingredients.map(i=>{const row=el('li','recipe-ingredient'),name=el('span','',MATERIALS[i.id].name),amount=el('strong');row.append(art(i.id),name,amount);ingredients.append(row);return {row,amount};});
   time.append(batchTime,total);
   const refresh=()=>{
    const n=Math.min(C.maxBatch,Math.max(1,Math.floor(Number(batch.value)||1)));
    stock.textContent=`${count(held(state().inventory,r.id))} owned · ${r.output} / batch`;ingredientLabel.textContent=`Ingredients · ${n} ${n===1?'batch':'batches'}`;
    workshop.requirements(r.id,n).forEach((i,index)=>{views[index].row.classList.toggle('material-missing',!!i.missing);views[index].row.classList.toggle('material-ready',!i.missing);views[index].amount.textContent=`${count(i.held)} / ${count(i.quantity)}`;});
    batchTime.textContent=`${workshop.seconds(r.id)}s / batch`;total.textContent=`${formatIdleTime(workshop.seconds(r.id)*n)} total → ${count(n*r.output)} items`;
   };hooks.push(refresh);batch.addEventListener('input',refresh);
   const batchLabel=el('label','','Batches');batchLabel.append(batch);actions.append(batchLabel,button('Queue craft',()=>act(()=>workshop.enqueue(r.id,Number(batch.value)),'Crafting queued. Missing ingredients can arrive later.')));card.append(actions);
   const quick=el('div','recipe-quick');for(const n of [1,10,100]){const craft=button(`Craft ${n}`,()=>act(()=>workshop.enqueue(r.id,n),`${n} batches queued.`));craft.setAttribute('aria-label',`Craft ${n} ${r.name} ${n===1?'batch':'batches'}`);quick.append(craft);}card.append(quick);
   const advanced=el('details','recipe-advanced'),repeat=el('div','crafting-toolbar'),target=number(state().targets[r.id]??80,`${r.name} repeat stock target`);
   advanced.append(el('summary','','Repeat & selling'));
   repeat.append(el('label','','Keep stock'),target,button('Maintain target',()=>act(()=>workshop.setTarget(r.id,Number(target.value)),'Target saved. The workshop repeats while ingredients arrive.')),button('Stop repeat',()=>act(()=>workshop.setTarget(r.id,0))));advanced.append(repeat,policyControls(r.id));card.append(advanced);grid.append(card);
  }
  const upcoming=CRAFTING_RECIPES.find(r=>!workshop.accessible(r.id));if(upcoming)content.append(el('p','crafting-summary',`Next recipe: ${upcoming.name} · Verdara level ${upcoming.level}${workshop.recipeUnlocked(upcoming.id)?' · discover its ingredients':' · unlock in Research'}.`));
 }
 const structure=()=>JSON.stringify([state().unlocked,state().researched,tab,simulation.discoveries.length,CRAFTING_RECIPES.filter(r=>workshop.accessible(r.id)).length,tab==='inventory'?null:state().queue.map(j=>[j.id,j.status]),workshop.band(simulation.planets[selectedWorld].departments[planetById[selectedWorld].department].value+1,selectedWorld)?.from]);
 function render(){const top=host.scrollTop;hooks=[];content.replaceChildren();signature=structure();if(!state().unlocked){content.append(el('h3','','Inventory & crafting unlock at Verdara level 500'),el('p','',`Reserve discovered fruit instead of selling it. Cargo delivers ingredients to Earth, where recipes turn them into upgrade materials. The first upgrade needs ${C.bands[0].materials[0].quantity} Apples.`));bands();}else if(tab==='inventory'){const inventory=createInventoryUI(content,simulation,{onChange});hooks.push(inventory.refresh);}else if(tab==='exports')exports();else manufacturing();host.scrollTop=top;refresh();}
 function refresh(){const editing=content.contains(document.activeElement)&&['INPUT','SELECT'].includes(document.activeElement?.tagName);if(signature!==structure()&&!editing){render();return;}hooks.forEach(fn=>fn());}
 render();return {refresh,destroy:()=>root.remove()};
}
