import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID,craftingBonuses} from './craftingResearch.js';
import {CRAFTING_RECIPE_BY_ID,MATERIALS} from './craftingRecipes.js';
import {CRAFTING} from './craftingConfig.js';
import {CRAFTING_TREE_LAYOUT,WORKSHOP_ROOT,craftingTreeEdges,craftingTreePath,craftingTreeLayout,visibleResearch,researchGroup} from './craftingResearchLayout.js';
import {planets} from './data.js';
import {materialIcon} from './materialArt.js';
import {economyMoney} from './economyFormat.js';
import {markAffordable} from './purchaseAlerts.js';
import {createWorkshopStats} from './workshopStats.js';
import {createFeatureLock} from './featureLock.js';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const svg=tag=>document.createElementNS?.('http://www.w3.org/2000/svg',tag)??document.createElement(tag);
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:1});
const researchName=tech=>tech.recipe?CRAFTING_RECIPE_BY_ID[tech.recipe].name:tech.name;
const technologies=CRAFTING_RESEARCH;

export function createCraftingResearchUI(host,simulation,{onPurchase=()=>{},feedback=()=>{},focusResearch}={}){
    const workshop=simulation.workshop,root=el('section','workshop-research');
    if(!simulation.crafting.unlocked){
        root.append(createFeatureLock(`Verdara \u00b7 Level ${CRAFTING.unlockLevel}`));host.append(root);
        let view;
        return {
            refresh(){if(view)view.refresh();else if(simulation.crafting.unlocked){root.remove?.();view=createCraftingResearchUI(host,simulation,{onPurchase,feedback});}},
            destroy(){if(view)view.destroy();else root.remove?.();}
        };
    }
    const stats=createWorkshopStats([
        ['Stations',()=>`${workshop.slots} / 4`],
        ['Crafting speed',()=>`${workshop.bonuses.speed.toFixed(2)}\u00d7`],
        ['Researched',()=>`${CRAFTING_RESEARCH.filter(t=>workshop.researchComplete(t.id)).length} / ${CRAFTING_RESEARCH.length}`]
    ]),status=el('p','workshop-research-status');
    status.setAttribute('role','status');
    root.append(stats.element,status);
    const controls=el('div','workshop-branch-controls'),branchLabel=el('label','','Product branch'),branchPicker=el('select');
    branchPicker.setAttribute('aria-label','Research product branch');
    for(const [id,label] of [...planets.map(p=>[p.department,`${p.name} · ${p.title}`]),['workshop','Workshop upgrades'],['freight','Freight engineering']]){
        const option=el('option','',label);option.value=id;branchPicker.append(option);
    }
    branchLabel.append(branchPicker);controls.append(branchLabel);root.append(controls);
    const legend=el('div','workshop-tree-legend');legend.append(el('span','complete','Complete'),el('span','available','Unlocked'),el('span','locked','Locked'));
    const viewport=el('div','workshop-tree-viewport'),board=el('div','workshop-tree-board'),links=svg('svg'),grid=el('div','workshop-tree-grid');
    viewport.setAttribute('tabindex','0');viewport.setAttribute('aria-label','Crafting research tree. Scroll to explore; select a research node for details.');
    links.setAttribute('class','workshop-tree-links');links.setAttribute('aria-hidden','true');
    const defs=svg('defs'),marker=svg('marker'),arrow=svg('path');
    marker.setAttribute('id','workshop-tree-arrow');marker.setAttribute('viewBox','0 0 10 10');marker.setAttribute('refX','9');marker.setAttribute('refY','5');marker.setAttribute('markerWidth','5');marker.setAttribute('markerHeight','5');marker.setAttribute('orient','auto');
    arrow.setAttribute('d','M 0 0 L 10 5 L 0 10 z');arrow.setAttribute('fill','context-stroke');marker.append(arrow);defs.append(marker);links.append(defs);
    board.append(links,grid);viewport.append(board);root.append(legend,viewport);
    const cards=new Map(),views=new Map(),edges=craftingTreeEdges().map(edge=>{
        const path=svg('path');path.dataset.from=edge.from;path.dataset.to=edge.to;path.setAttribute('marker-end','url(#workshop-tree-arrow)');links.append(path);return {...edge,path};
    });
    let layout=CRAFTING_TREE_LAYOUT,visible=new Set(technologies.map(t=>t.id)),group='fruit';
    const position=(card,id)=>{card.style.gridRow=String(layout[id].row);card.style.gridColumn=String(layout[id].column);grid.append(card);cards.set(id,card);};
    const foundation=el('article','workshop-foundation');foundation.append(el('strong','','Workshop'),el('span','',`Research recipes and upgrades`));position(foundation,WORKSHOP_ROOT);
    let selected=typeof focusResearch==='string'&&CRAFTING_RESEARCH_BY_ID[focusResearch]?focusResearch:!workshop.researchComplete('recipe-pressed-apple-juice')?'recipe-pressed-apple-juice':workshop.researchOffers().find(t=>t.canBuy)?.id??workshop.researchOffers().find(t=>t.available)?.id??'craft-speed-1';
    for(const tech of technologies){
        const card=el('button','workshop-tech'),heading=el('span','workshop-tech-heading'),state=el('small','workshop-tech-state');card.type='button';card.dataset.workshopResearch=tech.id;
        heading.append((tech.recipe??tech.icon)?materialIcon(tech.recipe??tech.icon):el('span','workshop-tech-symbol',tech.speed?'\u00bb':'\u25a6'),el('strong','',researchName(tech)));
        card.append(state,heading,el('small','workshop-node-level',tech.recipe?tech.branch:`Level ${tech.level.toLocaleString('en-US')} \u00b7 ${tech.branch}`));
        card.addEventListener('click',()=>select(tech.id));position(card,tech.id);views.set(tech.id,{card,state});
    }
    const inspector=el('section','workshop-tree-inspector'),identity=el('div','workshop-detail-copy'),heading=el('div','workshop-detail-heading'),icon=el('span'),title=el('h4'),benefit=el('p','workshop-tech-benefit'),recipeIngredients=el('div','workshop-recipe-ingredients');
    const requirements=el('div','workshop-detail-requirements'),level=el('p','workshop-tech-requirement'),parents=el('div','workshop-parent-links'),items=el('div','workshop-tech-items'),purchase=el('div','workshop-detail-purchase'),buy=el('button','research-buy');buy.type='button';
    inspector.setAttribute('aria-label','Selected research details');heading.append(icon,title);identity.append(heading,benefit,recipeIngredients);requirements.append(level,parents,items);purchase.append(buy);inspector.append(identity,requirements,purchase);root.append(inspector);host.append(root);
    let detailsId='',detailCosts=[];
    buy.addEventListener('click',()=>{
        if(!workshop.buyResearch(selected)){status.textContent='Research requirements not met.';refresh();return;}
        status.textContent=`${researchName(CRAFTING_RESEARCH_BY_ID[selected])} researched.`;feedback(cards.get(selected));onPurchase();refresh();
    });
    function showBranch(next){
        group=next;branchPicker.value=next;visible=visibleResearch(group);layout=craftingTreeLayout(visible);
        grid.style.gridTemplateRows=`64px repeat(${Math.max(...Object.values(layout).map(p=>p.row))-1},112px)`;
        for(const [id,card]of cards){card.hidden=id!==WORKSHOP_ROOT&&!visible.has(id);if(card.hidden)continue;card.style.gridRow=String(layout[id].row);card.style.gridColumn=String(layout[id].column);card.dataset.context=String(id!==WORKSHOP_ROOT&&researchGroup(CRAFTING_RESEARCH_BY_ID[id])!==group);}
        for(const edge of edges)edge.path.style.display=visible.has(edge.to)&&(edge.from===WORKSHOP_ROOT||visible.has(edge.from))?'':'none';
        viewport.scrollTop=0;draw();
    }
    branchPicker.addEventListener('change',()=>{showBranch(branchPicker.value);selected=technologies.find(t=>researchGroup(t)===group&&!workshop.researchComplete(t.id))?.id??technologies.find(t=>researchGroup(t)===group).id;refresh();cards.get(selected).scrollIntoView?.({block:'nearest',inline:'nearest'});});
    function select(id){selected=id;if(researchGroup(CRAFTING_RESEARCH_BY_ID[id])!==group)showBranch(researchGroup(CRAFTING_RESEARCH_BY_ID[id]));refresh();cards.get(id).scrollIntoView?.({block:'nearest',inline:'nearest'});}
    function draw(){
        if(!board.getBoundingClientRect)return;
        const rect=board.getBoundingClientRect();if(!rect.width)return;
        links.setAttribute('viewBox',`0 0 ${rect.width} ${rect.height}`);
        const relative=node=>{const r=node.getBoundingClientRect();return {x:r.left-rect.left,y:r.top-rect.top,width:r.width,height:r.height};};
        const gap=parseFloat(globalThis.getComputedStyle?.(grid).columnGap)||26;
        for(const edge of edges){
            const incoming=edges.filter(e=>e.to===edge.to);
            if(!visible.has(edge.to)||edge.from!==WORKSHOP_ROOT&&!visible.has(edge.from))continue;
            edge.path.setAttribute('d',craftingTreePath(relative(cards.get(edge.from)),relative(cards.get(edge.to)),{
                long:layout[edge.to].row-layout[edge.from].row>1,gap,input:incoming.indexOf(edge),inputs:incoming.length
            }));
        }
    }
    function refresh(){
        stats.refresh();
        foundation.className=`workshop-foundation ${simulation.crafting.unlocked?'researched':'locked'}`;
        const adjacent=new Set(edges.filter(e=>e.from===selected||e.to===selected).flatMap(e=>[e.from,e.to]));
        for(const tech of technologies){
            const offer=workshop.researchOffer(tech.id),v=views.get(tech.id),state=offer.done?'COMPLETE':offer.requirement?'LOCKED':offer.canBuy?'AVAILABLE':offer.requirements.some(i=>i.missing)?'MATERIALS NEEDED':'SAVING';
            v.card.className=`workshop-tech ${offer.done?'researched':offer.available?'available':'locked'}${tech.id===selected?' selected':adjacent.has(tech.id)?' connected':''}`;
            v.state.textContent=state;v.card.setAttribute('aria-pressed',String(tech.id===selected));
            v.card.setAttribute('aria-label',`${researchName(tech)}${tech.recipe?'':`, Level ${tech.level}`}, ${state.toLowerCase()}. Select to inspect research.`);
        }
        for(const edge of edges){
            const complete=workshop.researchComplete(edge.to),ready=edge.from===WORKSHOP_ROOT?simulation.crafting.unlocked:workshop.researchComplete(edge.from);
            edge.path.setAttribute('class',`workshop-tree-edge ${complete?'complete':ready?'ready':'locked'}${edge.from===selected||edge.to===selected?' highlighted':''}`);
        }
        const tech=CRAFTING_RESEARCH_BY_ID[selected],offer=workshop.researchOffer(selected);
        if(detailsId!==selected){
            detailsId=selected;icon.replaceChildren((tech.recipe??tech.icon)?materialIcon(tech.recipe??tech.icon):el('span','workshop-tech-symbol',tech.speed?'\u00bb':'\u25a6'));title.textContent=researchName(tech);
            recipeIngredients.replaceChildren();recipeIngredients.hidden=!tech.recipe;
            if(tech.recipe)for(const ingredient of CRAFTING_RECIPE_BY_ID[tech.recipe].ingredients){const row=el('div','material-row');row.append(materialIcon(ingredient.id),el('span','',`${ingredient.quantity} × ${MATERIALS[ingredient.id].name}`));recipeIngredients.append(row);}
            parents.replaceChildren();for(const id of tech.requires){const parent=el('button','',researchName(CRAFTING_RESEARCH_BY_ID[id]));parent.type='button';parent.dataset.researchParent=id;parent.addEventListener('click',()=>{select(id);cards.get(id).scrollIntoView?.({block:'nearest',inline:'nearest'});cards.get(id).focus();});parents.append(parent);}
            items.replaceChildren();detailCosts=tech.materials.map(item=>{const row=el('div','workshop-tech-item'),label=el('span');row.append(materialIcon(item.id),label);items.append(row);return {row,label};});
        }
        const prerequisite=tech.requires.find(id=>offer.requirement===`Research ${CRAFTING_RESEARCH_BY_ID[id].name}`);
        level.textContent=offer.done?'Complete':prerequisite?`Research ${researchName(CRAFTING_RESEARCH_BY_ID[prerequisite])}`:offer.requirement||(tech.recipe?'Unlocks a crafting recipe':`Verdara Level ${tech.level.toLocaleString('en-US')}`);
        for(const parent of parents.children){const done=workshop.researchComplete(parent.dataset.researchParent);parent.classList.toggle('complete',done);parent.setAttribute('aria-label',`${parent.textContent}, ${done?'complete':'required'}`);}
        benefit.textContent=tech.recipe?`${CRAFTING_RECIPE_BY_ID[tech.recipe].name} \u00b7 ${workshop.seconds(tech.recipe)}s / ${CRAFTING_RECIPE_BY_ID[tech.recipe].output} items`
            :tech.speed?`Crafting speed ${workshop.bonuses.speed.toFixed(2)}\u00d7${offer.done?'':` \u2192 ${craftingBonuses([...simulation.crafting.researched,tech.id]).speed.toFixed(2)}\u00d7`}`
            :tech.stations?`Stations ${offer.done?workshop.slots:`${workshop.slots} \u2192 ${workshop.slots+tech.stations}`}`:tech.description;
        offer.requirements.forEach((item,index)=>{const {row,label}=detailCosts[index];row.hidden=offer.done;row.classList.toggle('missing',!!item.missing);label.textContent=`${item.name} \u00b7 ${count(item.held)} / ${count(item.quantity)}`;});
        buy.textContent=offer.done?'\u2713 RESEARCHED':`Research \u00b7 ${economyMoney(offer.cost)}`;buy.disabled=!offer.canBuy;markAffordable(buy,offer.canBuy);
        buy.setAttribute('aria-label',offer.done?`${researchName(tech)} complete`:`Research ${researchName(tech)} for ${economyMoney(offer.cost)}${offer.requirements.map(i=>`, ${i.quantity} ${i.name}`).join('')}`);
    }
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(draw):null;observer?.observe(board);
    showBranch(researchGroup(CRAFTING_RESEARCH_BY_ID[selected]));refresh();draw();return {refresh,destroy(){observer?.disconnect();root.remove?.();}};
}
