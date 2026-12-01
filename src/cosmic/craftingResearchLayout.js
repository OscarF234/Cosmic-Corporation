import {CRAFTING_RESEARCH} from './craftingResearch.js';

// Presentation coordinates only. Unlocks and connections come from the actual
// research prerequisites; moving a node never changes its economic requirements.
export const WORKSHOP_ROOT='workshop-foundation';
export const CRAFTING_TREE_LAYOUT={
    [WORKSHOP_ROOT]:{row:1,column:3},
    'craft-speed-1':{row:2,column:1},
    'recipe-puree':{row:2,column:2},
    'recipe-smoothie':{row:2,column:3},
    'recipe-tropical':{row:2,column:4},
    'craft-station-2':{row:2,column:5},
    'craft-speed-2':{row:3,column:1},
    'recipe-compote':{row:3,column:2},
    'recipe-preserve':{row:3,column:3},
    'recipe-mixed-juice':{row:3,column:4},
    'craft-station-3':{row:3,column:5},
    'craft-speed-3':{row:4,column:1},
    'recipe-rainbow':{row:4,column:2},
    'recipe-glaze':{row:4,column:3},
    'recipe-crate':{row:5,column:3},
    'craft-station-4':{row:5,column:5}
};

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
