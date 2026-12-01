import {planetById} from './data.js';
import {RECIPES,RECIPE_BY_ID,RESOURCES,RAW_PRODUCTS} from './manufacturingRecipes.js';
import {MANUFACTURING as M} from './manufacturingConfig.js';
import {amount} from './manufacturingInventory.js';
import {economyMoney} from './economyFormat.js';
import {formatIdleTime} from './offlineEarnings.js';
import {productArt,isProductArtPending} from './universeProductArt.js';

const node=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
const button=(text,fn,cls='')=>{const e=node('button',cls,text);e.type='button';e.addEventListener('click',fn);return e;};
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
const select=(options,value,fn)=>{const e=node('select');for(const [id,name] of options){const o=node('option','',name);o.value=id;e.append(o);}e.value=value;e.addEventListener('change',()=>fn(e.value));return e;};
const input=(value,min,max,label)=>{const e=node('input');e.type='number';e.value=value;e.min=min;e.max=max;e.step=1;e.setAttribute('aria-label',label);return e;};
// Inventory IDs are namespaced; artwork is indexed by the original catalog ID.
const catalogProduct=resource=>({...resource,id:resource.productId??resource.id});
function resourceArtwork(id,cls=''){
    const resource=RESOURCES[id],frame=node('div',`manufacturing-art ${cls}`.trim());
    const product=RAW_PRODUCTS[id]?catalogProduct(resource):null;
    if(product&&!isProductArtPending(product)){
        const image=node('img');image.src=productArt(product);image.alt=resource.name;image.loading='lazy';image.decoding='async';frame.append(image);
    }else{
        frame.classList.add('manufacturing-art-placeholder');frame.setAttribute('role','img');frame.setAttribute('aria-label',`${resource.name} illustration pending`);
        // Reserved image space until manufactured-goods artwork is supplied.
        frame.innerHTML='<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="12" width="46" height="40" rx="7"/><circle cx="23" cy="25" r="5"/><path d="m12 46 14-13 10 9 7-6 10 10"/></svg>';
        frame.append(node('span','','Art pending'));
    }
    return frame;
}

export function createManufacturingUI(host,simulation,{onChange=()=>{},category='manufacturing',onRecipe=()=>{},onWorlds=()=>{},recipeId=null,quantity=1}={}){
    const factory=simulation.factory,state=()=>factory.state,root=node('div','earth-market');host.append(root);
    const tab=category==='orders'?'orders':'manufacturing';
    let group='all',sort='catalog',query='',page=0,signature='',hooks=[];
    const status=node('p','earth-status'),summary=node('p','earth-summary');
    status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const filters=node('div','earth-filters'),search=node('input');search.type='search';search.placeholder='Search recipes or ingredients';search.setAttribute('aria-label','Search recipes');
    search.addEventListener('input',()=>{query=search.value.toLowerCase().trim();page=0;renderContent();});
    const groupFilter=select([['all','All recipe groups'],...[...new Set(RECIPES.map(r=>r.group))].map(v=>[v,v])],group,v=>{group=v;page=0;recipeId=null;renderContent();});groupFilter.setAttribute('aria-label','Recipe group');
    const sorting=select([['catalog','Discovery order'],['name','Name'],['stock','Most in stock']],sort,v=>{sort=v;page=0;renderContent();});sorting.setAttribute('aria-label','Sort recipes');
    filters.append(search,groupFilter,sorting);filters.hidden=tab==='orders';
    const content=node('div','earth-content');root.append(summary,status,filters,content);
    const watch=(element,fn)=>{hooks.push(()=>element.textContent=fn());return element;};
    const act=(fn,message='Updated.')=>{const ok=fn();status.textContent=ok===false?'Could not complete that action. Check ingredients, production limits, and available tokens.':message;if(ok!==false){onChange();renderContent();}return ok;};
    const pager=total=>{const max=Math.max(1,Math.ceil(total/8));page=Math.min(page,max-1);const nav=node('div','earth-pagination');
        const back=button('Previous',()=>{page--;renderContent();}),next=button('Next',()=>{page++;renderContent();});back.disabled=page===0;next.disabled=page>=max-1;
        nav.append(back,node('span','',`Page ${page+1} / ${max} · ${total} recipes`),next);return nav;};
    const sorted=list=>list.sort(sort==='name'?(a,b)=>a.name.localeCompare(b.name):sort==='stock'?(a,b)=>amount(state().inventory,b.id)-amount(state().inventory,a.id):()=>0);
    const supplier=id=>RAW_PRODUCTS[id]?planetById[RAW_PRODUCTS[id].planetId].name:`Earth workshop · ${RECIPE_BY_ID[id].name}`;
    function inventoryControls(id){
        const controls=node('div','earth-stock-controls'),policy=state().policies[id]??{mode:RAW_PRODUCTS[id]?'sell':'store',target:0};
        const mode=select([['sell','Autosell'],['store','Stockpile'],['excess','Keep target, sell excess']],policy.mode,v=>act(()=>factory.setPolicy(id,v,Number(target.value))));mode.setAttribute('aria-label',`${RESOURCES[id].name} autosell`);
        const target=input(policy.target,0,M.maxInventory,`${RESOURCES[id].name} stock target`);target.addEventListener('change',()=>act(()=>factory.setPolicy(id,mode.value,Number(target.value))));
        const sell=button('Sell stored',()=>act(()=>factory.sell(id,Math.max(0,amount(state().inventory,id)-(mode.value==='excess'?Number(target.value):0))),'Stored goods sold at their delivery value.'));
        hooks.push(()=>sell.disabled=amount(state().inventory,id)<=(state().policies[id]?.mode==='excess'?state().policies[id].target:0));
        controls.append(mode,node('label','','Stock target'),target,sell);return controls;
    }
    function renderOrders(){
        const section=node('section','earth-orders');section.append(node('h3','','Custom Orders'),node('p','earth-help','Orders never expire. Payouts are fixed when offered. Fulfill or dismiss an order to free its slot at the next refresh.'));
        section.append(watch(node('small'),()=>`Board refresh in ${formatIdleTime(Math.max(0,state().nextMarket-simulation.elapsed))}`));
        for(const order of state().orders){
            const card=node('article','earth-order');card.dataset.order=order.id;const recipe=RECIPE_BY_ID[order.recipe];
            const reward=[order.cash?economyMoney(order.cash):'',order.tokens?`${order.tokens} Corporate Tokens`:''].filter(Boolean).join(' + ');
            card.append(node('strong','',recipe.name),node('small','',M.market.rewardTypes[order.rewardType??'supply'].name),
                watch(node('p'),()=>`${count(amount(state().inventory,order.recipe))} / ${order.quantity} ready · ${['Simple','Standard','Major'][order.difficulty]}`),node('p','earth-reward',reward));
            const fulfill=button('Fulfill order',()=>act(()=>factory.fulfill(order.id),'Earth order fulfilled. Cash and tokens received.'));hooks.push(()=>fulfill.disabled=amount(state().inventory,order.recipe)<order.quantity);
            card.append(fulfill,button('Make items',()=>onRecipe(order.recipe,order.quantity)),
                button('Dismiss',()=>act(()=>factory.dismiss(order.id),'Dismissed without penalty. New offers arrive at the next board refresh.')));section.append(card);
        }
        if(!state().orders.length)section.append(node('p','','Your next offers arrive at the scheduled refresh.'));content.append(section);
    }
    function renderQueue(){
        const section=node('section','earth-queue');section.append(node('h3','',`Workshop queue · ${factory.slots} ${factory.slots===1?'workshop':'workshops'}`));
        for(const job of state().queue){
            const row=node('article','earth-job');row.append(node('strong','',`${job.quantity} × ${RECIPE_BY_ID[job.recipe].name}`));
            const progress=node('progress');progress.max=1;progress.setAttribute('aria-label','Crafting progress');const detail=node('p');
            hooks.push(()=>{progress.value=job.status==='running'?Math.min(1,(simulation.elapsed-job.startedAt)/(job.endsAt-job.startedAt)):0;
                detail.textContent=job.status==='running'?`${formatIdleTime(Math.max(0,job.endsAt-simulation.elapsed))} remaining · ingredients consumed`:
                    `Waiting · ${factory.requirements(job.recipe,job.quantity).filter(i=>i.missing>0).map(i=>`${count(i.missing)} ${i.name} (${supplier(i.id)})`).join('; ')||'waiting for a workshop'}`;});
            row.append(progress,detail);if(job.status==='waiting')row.append(button('Remove queued job',()=>act(()=>factory.cancel(job.id))));section.append(row);
        }
        if(!state().queue.length)section.append(node('p','earth-help','Queue batches below. Ingredients are consumed when a job starts; completed goods enter inventory automatically. Waiting jobs allow other ready recipes to run.'));
        content.append(section);
    }
    function renderRecipes(){
        const accessible=RECIPES.filter(r=>factory.accessible(r.id));content.append(node('h3','',`Recipes · ${accessible.length} / ${RECIPES.length} discovered`));
        const list=sorted(accessible.filter(r=>(!recipeId||r.id===recipeId)&&(group==='all'||r.group===group)&&(r.name.toLowerCase().includes(query)||r.ingredients.some(i=>RESOURCES[i.id].name.toLowerCase().includes(query))))),navigation=pager(list.length),grid=node('div','earth-recipes');content.append(navigation,grid);
        for(const recipe of list.slice(page*8,page*8+8)){
            const card=node('article','earth-recipe');card.dataset.recipe=recipe.id;const batch=input(recipe.id===recipeId?quantity:1,1,M.maxBatch,`${recipe.name} batch quantity`),requirements=node('ul','earth-ingredients'),duration=node('small'),stock=node('p','earth-inventory');
            const heading=node('div','earth-recipe-heading'),identity=node('div');identity.append(node('small','',recipe.group),node('h4','',recipe.name));heading.append(resourceArtwork(recipe.id,'earth-recipe-art'),identity);
            const ingredientViews=recipe.ingredients.map(ingredient=>{
                const item=node('li','earth-ingredient'),details=node('div','earth-ingredient-details'),quantity=node('strong','earth-ingredient-quantity'),availability=node('small','earth-ingredient-availability');
                details.append(node('span','earth-ingredient-name',RESOURCES[ingredient.id].name),quantity,availability);item.append(resourceArtwork(ingredient.id,'earth-ingredient-art'),details);requirements.append(item);
                return {item,quantity,availability};
            });
            const refresh=()=>{const q=Math.max(1,Math.min(M.maxBatch,Math.floor(Number(batch.value)||1)));
                factory.requirements(recipe.id,q).forEach((ingredient,index)=>{
                    const view=ingredientViews[index];view.item.classList.toggle('missing',ingredient.missing>0);view.item.classList.toggle('ready',ingredient.missing===0);
                    view.quantity.textContent=`${count(ingredient.held)} / ${count(ingredient.required)}`;view.quantity.setAttribute('aria-label',`${count(ingredient.held)} in stock, ${count(ingredient.required)} required`);
                    view.availability.textContent=ingredient.missing?`Need ${count(ingredient.missing)}`:'Ready';view.item.title=`${ingredient.name} · ${supplier(ingredient.id)}`;
                });
                duration.textContent=`${formatIdleTime(recipe.seconds*q)} crafting · ingredients delivered to Earth`;
                stock.textContent=`${count(amount(state().inventory,recipe.id))} finished goods at Earth`;};hooks.push(refresh);batch.addEventListener('input',refresh);
            const actions=node('div','earth-recipe-actions');actions.append(node('label','','Batch'),batch,button('Queue batch',()=>act(()=>factory.enqueue(recipe.id,Number(batch.value)),'Batch queued. Missing ingredients are listed in the queue.')),
                button('Plan ingredients',()=>act(()=>factory.planSupply(recipe.id,Number(batch.value)),'Ingredients reserved. Each planet produces one missing ingredient. Click its product icon to switch to the next ingredient.')));
            if(state().automation.includes('repeat'))actions.append(button(state().repeats.includes(recipe.id)?'Stop repeat':'Repeat recipe',()=>act(()=>factory.setRepeat(recipe.id,!state().repeats.includes(recipe.id)))));
            if(state().automation.includes('planner'))actions.append(button('Maintain ingredients',()=>act(()=>factory.planSupply(recipe.id,Number(batch.value),true),'Supply manager switches between needed ingredients, one product at a time, and crafts intermediate goods.')));
            card.append(heading,requirements,duration,actions,stock,inventoryControls(recipe.id));grid.append(card);
        }
        content.append(node('p','earth-help','Discover products and establish their planets to unlock more recipes. Lifetime ingredients can be produced again after prestige; sale values cannot exceed the planet’s current product.'));
    }
    function renderAutomation(){
        const section=node('section','earth-automation');section.append(node('h3','','Corporate managers'));
        for(const u of M.automation){const card=node('article','earth-manager'),owned=state().automation.includes(u.id);
            const buy=button(owned?(u.id==='workshop'?'Hired':factory.enabled(u.id)?'Pause manager':'Resume manager'):`${u.cost} tokens · Hire`,
                ()=>act(()=>owned?factory.pauseManager(u.id,factory.enabled(u.id)):factory.buyAutomation(u.id),owned?'Manager preference saved.':'Manager hired permanently.'));
            hooks.push(()=>buy.disabled=owned?u.id==='workshop':state().tokens<u.cost);card.append(node('strong','',u.name),node('p','',u.description),buy);section.append(card);}
        if(Object.keys(state().supply).length||state().repeats.length)section.append(button('Pause ingredient & repeat automation',()=>act(()=>{state().supply={};state().repeats=[];return true;},'Ingredient management and recipe repeats paused. Queued jobs continue.')));content.append(section);
    }
    function structure(){return JSON.stringify([state().unlocked,simulation.discoveries.length,state().automation,state().queue.map(j=>[j.id,j.status]),state().orders.map(o=>o.id)]);}
    function renderContent(){
        const top=host.scrollTop;hooks=[];content.replaceChildren();signature=structure();
        if(!state().unlocked){content.append(node('h3','','Manufacturing at Product Level 500'),node('p','earth-help','Develop Verdara to level 500 to unlock recipes and Earth Custom Orders. Until then, planets keep producing and autoselling normally.'));refresh();return;}
        if(tab==='orders')renderOrders();else{
            if(!state().crafted)content.append(node('p','earth-help',"Choose a recipe and queue a batch. Click each planet's product icon to choose ingredients and stockpile them. Finished goods are used to fulfill Custom Orders on Earth."));
            if(recipeId)content.append(button('All recipes',()=>{recipeId=null;renderContent();}));
            content.append(button(`Hidden worlds - ${simulation.universe1Progress().completed} / 4 completed`,onWorlds,'hidden-worlds-open'));
            renderQueue();renderRecipes();renderAutomation();}
        host.scrollTop=top;refresh();
    }
    function render(){renderContent();}
    function refresh(){summary.textContent=`${count(state().tokens)} Corporate Tokens · ${count(state().crafted)} goods crafted · ${count(state().fulfilled)} orders fulfilled`;
        const editing=['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)&&content.contains(document.activeElement);
        if(signature!==structure()&&!editing){renderContent();return;}for(const hook of hooks)hook();}
    render();return {refresh,destroy:()=>root.remove()};
}

export function createProductionPicker(host,simulation,planetId,{onChange=()=>{},onSelect=()=>{}}={}){
    const factory=simulation.factory,root=node('div','earth-market production-picker');host.append(root);
    const search=node('input');search.type='search';search.placeholder='Search discovered products';search.setAttribute('aria-label','Search production products');
    const list=node('div','production-options'),status=node('p','earth-status'),settings=node('section','production-stock-settings');
    const automatic=button('Follow newest discoveries',()=>{factory.selectProduction(planetId);onSelect();render();});
    const help=node('p','earth-help','This planet produces one product at a time, using its full production and shipping capacity. Already-produced cargo keeps its original contents and value.');
    root.append(help,automatic,search,status,settings,list);
    let page=0,lastProduct='',hooks=[];
    function render(){
        hooks=[];list.replaceChildren();settings.replaceChildren();
        const selected=factory.producing(planetId),resource=RAW_PRODUCTS[selected];lastProduct=selected;
        const mode=factory.state.policies[selected]??{mode:'sell',target:0};
        settings.append(node('strong','',`Producing: ${resource.name}`));
        const stock=node('p','earth-inventory');hooks.push(()=>stock.textContent=`${count(amount(factory.state.inventory,selected))} at Earth · ${count(Math.max(0,factory.pipeline(selected)-amount(factory.state.inventory,selected)))} waiting / incoming`);settings.append(stock);
        if(factory.state.unlocked){
            const policy=select([['sell','Autosell'],['store','Stockpile for recipes'],['excess','Keep target, sell excess']],mode.mode,value=>{
                if(factory.setPolicy(selected,value,Number(target.value))){onChange();status.textContent='Inventory setting saved.';}
            });policy.setAttribute('aria-label',`${resource.name} autosell`);
            const target=input(mode.target,0,M.maxInventory,`${resource.name} stock target`);
            target.addEventListener('change',()=>{if(factory.setPolicy(selected,policy.value,Number(target.value)))onChange();else status.textContent='Enter a valid stock target.';});
            const sell=button('Sell stored excess',()=>{
                const reserve=factory.state.policies[selected]?.mode==='excess'?factory.state.policies[selected].target:0;
                if(factory.sell(selected,Math.max(0,amount(factory.state.inventory,selected)-reserve))){onChange();status.textContent='Stored goods sold.';}
            });hooks.push(()=>sell.disabled=amount(factory.state.inventory,selected)<=(factory.state.policies[selected]?.mode==='excess'?factory.state.policies[selected].target:0));
            const controls=node('div','earth-stock-controls');controls.append(policy,node('label','','Stock target'),target,sell);settings.append(controls);
        }else settings.append(node('p','earth-help','Inventory and crafting unlock at Verdara level 500. Products autosell on delivery until then.'));
        const matches=factory.resources().filter(r=>r.planetId===planetId&&factory.known(r.id)&&r.name.toLowerCase().includes(search.value.toLowerCase().trim()));
        const pages=Math.max(1,Math.ceil(matches.length/12));page=Math.min(page,pages-1);
        for(const r of matches.slice(page*12,page*12+12)){
            const choice=button('',()=>{if(factory.selectProduction(planetId,r.id)){onSelect();render();}},'production-option');choice.dataset.productionProduct=r.id;
            choice.setAttribute('aria-pressed',String(r.id===selected));
            const product=catalogProduct(r),image=node('img');if(!isProductArtPending(product))image.src=productArt(product);else image.hidden=true;image.alt='';image.loading='lazy';image.decoding='async';
            choice.append(image,node('strong','',r.name),node('small','',`${economyMoney(factory.product(r.id).price)} / unit`));list.append(choice);
        }
        const navigation=node('div','production-pagination'),previous=button('Previous',()=>{page--;render();}),next=button('Next',()=>{page++;render();});
        previous.disabled=page===0;next.disabled=page>=pages-1;navigation.append(previous,node('span','',`${page+1} / ${pages}`),next);list.append(navigation);refresh();
    }
    function refresh(){if(lastProduct!==factory.producing(planetId)&&!settings.contains(document.activeElement)){render();return;}for(const hook of hooks)hook();}
    search.addEventListener('input',()=>{page=0;render();});render();return {refresh,destroy:()=>root.remove()};
}
