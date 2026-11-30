import {research,researchById} from './data.js';
import {RESEARCH_BRANCHES} from './researchBalance.js';
import {ECONOMY} from './economyConfig.js';
import {economyMoney} from './economyFormat.js';
import {markAffordable} from './purchaseAlerts.js';

const element=(tag,cls='',text='')=>{
    const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;
};
const svgElement=tag=>document.createElementNS?.('http://www.w3.org/2000/svg',tag)??document.createElement(tag);

export function createResearchTree(body,simulation,{onPurchase=()=>{},feedback=()=>{}}={}) {
    const note=element('p','panel-note research-tree-note'),jumps=element('nav','research-jumps');
    jumps.setAttribute('aria-label','Research tree sections');
    const board=element('div','research-board research-tree'),headings=element('div','research-branches');
    RESEARCH_BRANCHES.forEach(name=>headings.append(element('h3','',name)));
    const grid=element('div','research-tree-grid'),links=svgElement('svg');
    links.setAttribute('class','research-links');links.setAttribute('aria-hidden','true');
    board.append(links,headings,grid);body.append(note,jumps,board);
    const cards=new Map(),edges=[];
    for(const tech of [...research].sort((a,b)=>a.row-b.row||a.column-b.column)) {
        const card=element('article','research-node research-tree-node'),title=element('h4','',tech.name);
        card.dataset.research=tech.id;card.style.gridRow=String(tech.row);card.style.gridColumn=String(tech.column);
        const state=element('span','research-state'),requirement=element('small','research-requirement');
        const discount=element('small','research-discount'),buy=element('button','research-buy');
        buy.type='button';buy.addEventListener('click',()=>{
            if(simulation.buyResearch(tech.id)){feedback(card);onPurchase();refresh();}
        });
        requirement.id=`research-needs-${tech.id}`;buy.setAttribute('aria-describedby',requirement.id);
        card.append(state,title,element('p','',tech.description),requirement,discount,buy);
        grid.append(card);cards.set(tech.id,{card,state,requirement,discount,buy});
    }
    for(const [label,id] of [['Foundations','production'],['Industry refinements','quality'],['Space & prestige','infrastructure']]) {
        const jump=element('button','',label);jump.type='button';jump.dataset.researchJump=id;
        jump.addEventListener('click',()=>cards.get(id).card.scrollIntoView?.({block:'start',behavior:'auto'}));jumps.append(jump);
    }
    for(const tech of research)for(const parent of tech.requires) {
        const path=svgElement('path');path.setAttribute('class','research-edge');
        path.dataset.from=parent;path.dataset.to=tech.id;
        links.append(path);edges.push({parent,child:tech.id,path});
    }
    function draw() {
        if(!board.getBoundingClientRect)return;
        const rect=board.getBoundingClientRect();if(!rect.width)return;
        links.setAttribute('viewBox',`0 0 ${rect.width} ${rect.height}`);
        for(const {parent,child,path} of edges) {
            const a=cards.get(parent).card.getBoundingClientRect(),b=cards.get(child).card.getBoundingClientRect();
            let d;
            if(researchById[parent].row===researchById[child].row) {
                const x=a.right-rect.left,y=a.top+a.height/2-rect.top,endX=b.left-rect.left;
                d=`M ${x} ${y} H ${endX}`;
            } else if(researchById[child].row===researchById[parent].row+1) {
                const x=a.left+a.width/2-rect.left,y=a.bottom-rect.top,endX=b.left+b.width/2-rect.left,endY=b.top-rect.top;
                const bend=y+(endY-y)/2;d=`M ${x} ${y} V ${bend} H ${endX} V ${endY}`;
            } else {
                // Long expansion/prestige connections follow the empty rails
                // beside a branch, never pass through optional research cards.
                const source=researchById[parent],target=researchById[child];
                const left=source.column===target.column?source.column===1:target.column<source.column;
                const x=(left?a.left:a.right)-rect.left,y=a.top+a.height/2-rect.top,rail=x+(left?-12:12);
                if(source.column===target.column) {
                    const endX=(left?b.left:b.right)-rect.left,endY=b.top+b.height/2-rect.top;
                    d=`M ${x} ${y} H ${rail} V ${endY} H ${endX}`;
                } else {
                    const endX=b.left+b.width/2-rect.left,endY=b.top-rect.top,bend=endY-18;
                    d=`M ${x} ${y} H ${rail} V ${bend} H ${endX} V ${endY}`;
                }
            }
            path.setAttribute('d',d);
        }
    }
    function refresh() {
        const pointPercent=ECONOMY.quests.researchDiscountPerPoint*100,cap=ECONOMY.quests.researchDiscountCap*100;
        note.textContent=`Choose a branch. Industry refinements are optional; expansion follows its own connections. ${simulation.researchPoints} quest points · ${pointPercent}% off each, up to ${cap}%. All research stays permanent through prestige.`;
        for(const tech of research) {
            const offer=simulation.researchOffer(tech.id),v=cards.get(tech.id);
            v.card.className=`research-node research-tree-node ${offer.done?'researched':offer.available?'available':'locked'}`;
            v.state.textContent=offer.done?'COMPLETE':offer.canBuy?'AVAILABLE':offer.available?'SAVING':tech.galaxy?'AFTER PRESTIGE':'LOCKED';
            v.requirement.textContent=offer.requirement||(offer.done?'Permanent benefit':tech.requires.length?'Prerequisites complete':'Independent starting branch');
            v.discount.textContent=!offer.done&&offer.points?`${Math.round(offer.discount*100)}% quest discount · ${offer.points} points`:'';
            v.buy.textContent=offer.done?'✓ RESEARCHED':`Research · ${economyMoney(offer.cost)}`;
            v.buy.disabled=!offer.canBuy;markAffordable(v.buy,offer.canBuy);
            v.buy.setAttribute('aria-label',offer.done?`${tech.name} researched`:`Research ${tech.name} for ${economyMoney(offer.cost)}`);
        }
        for(const {parent,child,path} of edges)path.setAttribute('class',`research-edge ${simulation.researched.includes(child)?'complete':simulation.researched.includes(parent)?'ready':''}`);
    }
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(draw):null;
    observer?.observe(board);for(const {card} of cards.values())observer?.observe(card);
    refresh();draw();
    return {refresh,destroy(){observer?.disconnect();}};
}
