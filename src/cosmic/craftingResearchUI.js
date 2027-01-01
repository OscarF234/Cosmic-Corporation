import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID,craftingBonuses} from './craftingResearch.js';
import {CRAFTING_RECIPE_BY_ID} from './craftingRecipes.js';
import {CRAFTING} from './craftingConfig.js';
import {createResearchAtlas,researchAtlasPath,nextIntendedResearch} from './researchAtlas.js';
import {ResearchTreeCamera,bindResearchTreeCamera} from './researchTreeCamera.js';
import {materialIcon} from './materialArt.js';
import {economyMoney} from './economyFormat.js';
import {markAffordable} from './purchaseAlerts.js';
import {createFeatureLock} from './featureLock.js';
import {createResearchIngredientIcon,researchIngredientName,maskResearchIngredientNames} from './researchIngredientUI.js';
import {recipeUseLabel} from './recipeUses.js';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const svg=tag=>document.createElementNS?.('http://www.w3.org/2000/svg',tag)??document.createElement(tag);
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:1});
const researchName=tech=>tech.recipe?CRAFTING_RECIPE_BY_ID[tech.recipe].name:tech.name;
const technologies=CRAFTING_RESEARCH;
const researchIcon=tech=>{
    if(tech?.recipe??tech?.icon)return materialIcon(tech.recipe??tech.icon);
    const icon=svg('svg');icon.setAttribute('class','workshop-upgrade-icon');icon.setAttribute('viewBox','0 0 48 48');icon.setAttribute('aria-hidden','true');
    const shape=svg('path');shape.setAttribute('fill','none');shape.setAttribute('stroke','currentColor');shape.setAttribute('stroke-width','2.5');shape.setAttribute('stroke-linecap','round');shape.setAttribute('stroke-linejoin','round');
    shape.setAttribute('d',tech?.speed?'M 9 34 A 18 18 0 1 1 39 34 M 24 26 L 34 15 M 12 30 H 15 M 14 15 L 17 18 M 24 9 V 13 M 33 30 H 36 M 20 34 H 28'
        :tech?.stations?'M 5 14 H 43 V 38 H 5 Z M 5 21 H 43 M 17 21 V 38 M 31 21 V 38 M 10 9 H 14 M 22 9 H 26 M 34 9 H 38 M 10 27 H 12 M 23 27 H 25 M 36 27 H 38'
        :'M 7 38 V 18 L 18 12 V 22 L 29 16 V 26 H 41 V 38 Z M 10 10 H 14 V 16 M 12 30 H 17 M 23 30 H 28 M 34 30 H 37');
    icon.append(shape);return icon;
};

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
    const status=el('p','workshop-research-status');
    status.setAttribute('role','status');
    root.append(status);
    const controls=el('div','workshop-tree-controls'),navigation=el('div','workshop-tree-navigation');
    const legend=el('div','workshop-tree-legend');legend.append(el('span','complete','Complete'),el('span','available','Unlocked'),el('span','locked','Locked'));
    const zoomOut=el('button','','−'),zoomValue=el('span','workshop-tree-zoom'),zoomIn=el('button','','+'),focus=el('button','','Selected');
    for(const [button,action,label]of [[zoomOut,'zoom-out','Zoom research tree out'],[zoomIn,'zoom-in','Zoom research tree in'],[focus,'focus','Center selected research']]){
        button.type='button';button.dataset.researchAction=action;button.setAttribute('aria-label',label);
    }
    navigation.append(zoomOut,zoomValue,zoomIn,focus);controls.append(legend,el('small','workshop-tree-help','Drag to pan · Scroll to zoom'),navigation);root.append(controls);
    const viewport=el('div','workshop-tree-viewport'),board=el('div','workshop-tree-board'),links=svg('svg'),grid=el('div','workshop-tree-grid');
    viewport.setAttribute('tabindex','0');viewport.setAttribute('aria-label','Research tree. Drag to pan, scroll to zoom. Arrow keys pan; plus and minus zoom; Home centers selected research.');
    links.setAttribute('class','workshop-tree-links');links.setAttribute('aria-hidden','true');
    board.append(links,grid);viewport.append(board);root.append(viewport);
    const tree=createResearchAtlas(),camera=new ResearchTreeCamera(tree.width,tree.height);
    camera.zoom=.75;
    board.style.width=`${tree.width}px`;board.style.height=`${tree.height}px`;links.setAttribute('viewBox',`0 0 ${tree.width} ${tree.height}`);
    const cards=new Map(),views=new Map(),edges=tree.edges.map(edge=>{
        const path=svg('path');path.dataset.from=edge.from;path.dataset.to=edge.to;path.setAttribute('d',researchAtlasPath(tree.nodes[edge.from],tree.nodes[edge.to]));links.append(path);return {...edge,path};
    });
    const position=(card,id)=>{const p=tree.nodes[id];card.style.left=`${p.x}px`;card.style.top=`${p.y}px`;card.style.width=`${p.width}px`;card.style.height=`${p.height}px`;grid.append(card);cards.set(id,card);};
    let selected=typeof focusResearch==='string'&&CRAFTING_RESEARCH_BY_ID[focusResearch]?focusResearch:tree.root;
    for(const tech of technologies){
        const card=el('button','workshop-tech');card.type='button';card.dataset.workshopResearch=tech.id;
        card.append(researchIcon(tech));
        card.addEventListener('click',()=>select(tech.id));position(card,tech.id);views.set(tech.id,{card});
    }
    const inspector=el('section','workshop-tree-inspector'),identity=el('div','workshop-detail-copy'),icon=el('div','workshop-detail-art'),title=el('h4'),benefit=el('p','workshop-tech-benefit'),ingredients=el('div','workshop-detail-ingredients'),recipeIngredients=el('div','workshop-recipe-ingredients');
    const level=el('p','workshop-tech-requirement'),parents=el('div','workshop-parent-links'),items=el('div','workshop-tech-items'),purchase=el('div','workshop-detail-purchase'),buy=el('button','research-buy');buy.type='button';
    const costLabel=el('small','workshop-cost-label','Research cost');
    inspector.setAttribute('aria-label','Selected research details');identity.append(title,benefit,level,parents);ingredients.append(el('small','','Ingredients'),recipeIngredients);purchase.append(costLabel,items,buy);inspector.append(icon,identity,ingredients,purchase);root.append(inspector);host.append(root);
    let detailsId='',detailCosts=[],recipeViews=[],statusTimer;
    function announce(text){
        clearTimeout(statusTimer);status.textContent=text;
        statusTimer=setTimeout(()=>status.textContent='',2200);
    }
    buy.addEventListener('click',()=>{
        const purchased=selected;
        if(!workshop.buyResearch(purchased)){announce('Research requirements not met.');refresh();return;}
        selected=nextIntendedResearch(purchased,simulation.crafting.researched)??purchased;
        announce(`${researchName(CRAFTING_RESEARCH_BY_ID[purchased])} researched.`);
        refresh();feedback(cards.get(purchased));onPurchase();
    });
    function renderCamera(){board.style.transform=camera.transform;viewport.dataset.zoom=String(camera.zoom);zoomValue.textContent=`${Math.round(camera.zoom*100)}%`;zoomOut.disabled=camera.zoom<=.2;zoomIn.disabled=camera.zoom>=1.5;}
    function centerSelected(){camera.focus(tree.nodes[selected]);renderCamera();}
    function select(id){selected=id;refresh();}
    zoomOut.addEventListener('click',()=>{camera.zoomAt(camera.zoom/1.2);renderCamera();});
    zoomIn.addEventListener('click',()=>{camera.zoomAt(camera.zoom*1.2);renderCamera();});
    focus.addEventListener('click',centerSelected);
    const disposeCamera=bindResearchTreeCamera(viewport,camera,renderCamera,centerSelected);
    function refresh(){
        const adjacent=new Set(edges.filter(e=>e.from===selected||e.to===selected).flatMap(e=>[e.from,e.to]));
        for(const tech of technologies){
            const offer=workshop.researchOffer(tech.id),v=views.get(tech.id),state=offer.done?'COMPLETE':offer.requirement?'LOCKED':offer.canBuy?'AVAILABLE':offer.requirements.some(i=>i.missing)?'MATERIALS NEEDED':'SAVING';
            v.card.className=`workshop-tech ${offer.done?'researched':offer.available?'available':'locked'}${tech.id===selected?' selected':adjacent.has(tech.id)?' connected':''}`;
            v.card.title=`${researchName(tech)} · ${state.toLowerCase()}`;v.card.setAttribute('aria-pressed',String(tech.id===selected));
            v.card.setAttribute('aria-label',`${researchName(tech)}${tech.recipe?'':`, Level ${tech.level}`}, ${state.toLowerCase()}. Select to inspect research.`);
        }
        for(const edge of edges){
            const complete=workshop.researchComplete(edge.to),ready=workshop.researchComplete(edge.from);
            edge.path.setAttribute('class',`workshop-tree-edge ${complete?'complete':ready?'ready':'locked'}${edge.from===selected||edge.to===selected?' highlighted':''}`);
        }
        const tech=CRAFTING_RESEARCH_BY_ID[selected],offer=workshop.researchOffer(selected);
        const ingredientIds=new Set([...tech.materials.map(i=>i.id),...(tech.recipe?CRAFTING_RECIPE_BY_ID[tech.recipe].ingredients.map(i=>i.id):[])]);
        if(detailsId!==selected){
            detailsId=selected;icon.replaceChildren(researchIcon(tech));title.textContent=researchName(tech);
            inspector.dataset.recipe=String(!!tech.recipe);ingredients.hidden=!tech.recipe;
            recipeIngredients.replaceChildren();recipeViews=[];
            if(tech.recipe)for(const ingredient of CRAFTING_RECIPE_BY_ID[tech.recipe].ingredients){const row=el('div','material-row'),label=el('span'),art=createResearchIngredientIcon(workshop,ingredient.id);row.append(art.element,label);recipeIngredients.append(row);recipeViews.push({art,label,quantity:ingredient.quantity});}
            parents.replaceChildren();for(const id of tech.requires){const parent=el('button');parent.type='button';parent.dataset.researchParent=id;parent.addEventListener('click',()=>{select(id);cards.get(id).focus({preventScroll:true});});parents.append(parent);}
            items.replaceChildren();detailCosts=tech.materials.map(item=>{const row=el('div','workshop-tech-item'),label=el('span'),art=createResearchIngredientIcon(workshop,item.id);row.append(art.element,label);items.append(row);return {row,label,art};});
        }
        for(const view of recipeViews)view.label.textContent=`${view.quantity} × ${view.art.refresh()}`;
        const prerequisite=tech.requires.find(id=>offer.requirement===`Research ${CRAFTING_RESEARCH_BY_ID[id].name}`);
        level.textContent=maskResearchIngredientNames(offer.done?'Complete':prerequisite?`Research ${researchName(CRAFTING_RESEARCH_BY_ID[prerequisite])}`:offer.requirement||(tech.recipe?'Unlocks a crafting recipe':`Verdara Level ${tech.level.toLocaleString('en-US')}`),workshop,ingredientIds);
        for(const parent of parents.children){const definition=CRAFTING_RESEARCH_BY_ID[parent.dataset.researchParent],done=workshop.researchComplete(definition.id);parent.textContent=definition.recipe&&ingredientIds.has(definition.recipe)?researchIngredientName(workshop,definition.recipe):researchName(definition);parent.classList.toggle('complete',done);parent.setAttribute('aria-label',`${parent.textContent}, ${done?'complete':'required'}`);}
        benefit.textContent=tech.recipe?`${CRAFTING_RECIPE_BY_ID[tech.recipe].output} items \u00b7 ${workshop.seconds(tech.recipe)}s · ${recipeUseLabel(tech.recipe)}`
            :tech.speed?`Crafting speed ${workshop.bonuses.speed.toFixed(2)}\u00d7${offer.done?'':` \u2192 ${craftingBonuses([...simulation.crafting.researched,tech.id]).speed.toFixed(2)}\u00d7`}`
            :tech.stations?`Stations ${offer.done?workshop.slots:`${workshop.slots} \u2192 ${workshop.slots+tech.stations}`}`:tech.description;
        offer.requirements.forEach((item,index)=>{const {row,label,art}=detailCosts[index];row.hidden=offer.done;row.classList.toggle('missing',!!item.missing);label.textContent=`${art.refresh()} \u00b7 ${count(item.held)} / ${count(item.quantity)}`;});
        costLabel.hidden=offer.done||!offer.requirements.length;
        buy.textContent=offer.done?'\u2713 RESEARCHED':`Research \u00b7 ${economyMoney(offer.cost)}`;buy.disabled=!offer.canBuy;markAffordable(buy,offer.canBuy);
        buy.setAttribute('aria-label',offer.done?`${researchName(tech)} complete`:`Research ${researchName(tech)} for ${economyMoney(offer.cost)}${offer.requirements.map(i=>`, ${i.quantity} ${researchIngredientName(workshop,i.id)}`).join('')}`);
    }
    let framed=false;
    const resize=()=>{
        camera.resize(viewport.clientWidth||1000,viewport.clientHeight||400);
        if(!framed){framed=true;centerSelected();}else renderCamera();
    };
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;observer?.observe(viewport);
    refresh();resize();return {refresh,destroy(){clearTimeout(statusTimer);observer?.disconnect();disposeCamera();root.remove?.();}};
}
