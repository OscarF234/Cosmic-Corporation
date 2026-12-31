import {CRAFTING_RESEARCH,CRAFTING_RESEARCH_BY_ID} from './craftingResearch.js';
import {CRAFTING_RECIPE_BY_ID} from './craftingRecipes.js';
import {planetById} from './data.js';

// Presentation coordinates only. Unlocks and connections come from the actual
// research prerequisites; moving a node never changes its economic requirements.
export const WORKSHOP_ROOT='workshop-foundation';
export const researchGroup=tech=>tech.id.startsWith('network-')?'freight':!tech.recipe?'workshop':planetById[CRAFTING_RECIPE_BY_ID[tech.recipe].planetId??'venus'].department;
export function visibleResearch(group){
    const primary=CRAFTING_RESEARCH.filter(t=>researchGroup(t)===group),visible=new Set();
    function add(id){if(visible.has(id))return;visible.add(id);CRAFTING_RESEARCH_BY_ID[id].requires.forEach(add);}
    primary.forEach(t=>add(t.id));
    const ids=new Set(primary.map(t=>t.id));
    // Show the next branch entrances as connected nodes, not a separate list.
    const entrance=tech=>researchGroup(tech)==='workshop'?['craft-speed-1','craft-station-2'].includes(tech.id)
        :CRAFTING_RESEARCH.filter(t=>researchGroup(t)===researchGroup(tech)).sort((a,b)=>a.level-b.level)[0]===tech;
    CRAFTING_RESEARCH.filter(t=>t.requires.some(id=>ids.has(id))&&(ids.has(t.id)||entrance(t))).forEach(t=>add(t.id));
    return visible;
}
export function craftingTreeLayout(ids=new Set(CRAFTING_RESEARCH.map(t=>t.id))){
    const levels=new Map(),layout={[WORKSHOP_ROOT]:{row:1,column:3}};
    function rank(id,trail=new Set()){
        if(levels.has(id))return levels.get(id);
        if(trail.has(id))throw Error(`Research cycle at ${id}`);
        const parents=CRAFTING_RESEARCH_BY_ID[id].requires.filter(id=>ids.has(id));
        const value=1+Math.max(0,...parents.map(parent=>rank(parent,new Set(trail).add(id))));levels.set(id,value);return value;
    }
    [...ids].forEach(id=>rank(id));let row=2;
    for(const level of [...new Set(levels.values())].sort((a,b)=>a-b)){
        const tier=CRAFTING_RESEARCH.filter(t=>ids.has(t.id)&&levels.get(t.id)===level);
        for(let start=0;start<tier.length;start+=6){const slice=tier.slice(start,start+6),left=Math.floor((6-slice.length)/2)+1;
            slice.forEach((tech,index)=>layout[tech.id]={row,column:left+index});row++;
        }
    }
    return layout;
}
export const CRAFTING_TREE_LAYOUT=craftingTreeLayout();

export const craftingTreeEdges=(technologies=CRAFTING_RESEARCH)=>technologies.flatMap(tech=>
    (tech.requires.length?tech.requires:[WORKSHOP_ROOT]).map(parent=>({from:parent,to:tech.id})));

// Long connections follow the open gutter beside a column, so they never run
// through intermediate cards. Input ports separate prerequisite merge arrows.
export function craftingTreePath(source,target,{long=false,gap=26,input=0,inputs=1}={}){
    const startX=source.x+source.width/2,startY=source.y+source.height;
    const endX=target.x+target.width/2+(input-(inputs-1)/2)*12,endY=target.y;
    if(!long){const bend=(startY+endY)/2+input*4;return `M ${startX} ${startY} V ${bend} H ${endX} V ${endY}`;}
    const right=endX>=startX,rail=right?source.x+source.width+gap/2:source.x-gap/2;
    return `M ${startX} ${startY} V ${startY+16} H ${rail} V ${endY-18-input*4} H ${endX} V ${endY}`;
}
