import {CRAFTING_RESEARCH} from './craftingResearch.js';
import {CRAFTING_RECIPE_BY_ID} from './craftingRecipes.js';

export const RESEARCH_START='recipe-pressed-apple-juice';
export const RESEARCH_ATLAS={nodeWidth:112,nodeHeight:112,siblingGap:18,rowGap:32,padding:40};
const family=tech=>tech.id.startsWith('network-')?'freight':tech.recipe?(CRAFTING_RECIPE_BY_ID[tech.recipe].planetId??'venus'):tech.speed?'speed':tech.stations?'stations':'freight';

// A compact, two-sided spanning tree of real prerequisites. Apple Juice is the
// actual root; additional requirements remain in the purchase inspector.
export function createResearchAtlas(technologies=CRAFTING_RESEARCH){
    const byId=new Map(technologies.map(t=>[t.id,t])),ranks=new Map(),parents={},children=new Map(technologies.map(t=>[t.id,[]]));
    function rank(id,trail=new Set()){
        if(ranks.has(id))return ranks.get(id);
        if(trail.has(id))throw Error(`Research cycle at ${id}`);
        const tech=byId.get(id);if(!tech)throw Error(`Unknown research prerequisite ${id}`);
        const n=1+Math.max(0,...tech.requires.map(p=>rank(p,new Set(trail).add(id))));ranks.set(id,n);return n;
    }
    for(const tech of technologies)rank(tech.id);
    const root=byId.has(RESEARCH_START)?RESEARCH_START:technologies.find(t=>!t.requires.length)?.id;
    if(!root)throw Error('Research tree needs a starting recipe.');
    for(const tech of technologies){
        if(tech.id===root)continue;
        const primary=[...tech.requires].sort((a,b)=>rank(b)-rank(a)||Number(family(byId.get(b))===family(tech))-Number(family(byId.get(a))===family(tech)))[0]??root;
        parents[tech.id]=primary;children.get(primary).push(tech.id);
    }
    for(const list of children.values())list.sort((a,b)=>byId.get(a).level-byId.get(b).level||a.localeCompare(b));
    const c=RESEARCH_ATLAS,nodes={};
    // Pack siblings using the occupied range at each depth. This avoids leaving
    // a whole empty lane beside a branch that only becomes wide much later.
    function pack(id,list=children.get(id)){
        const placed=[],ranges=[];
        for(const child of list){
            const branch=pack(child);let shift=0;
            branch.ranges.forEach((range,depth)=>{
                if(ranges[depth])shift=Math.max(shift,ranges[depth].max+c.nodeHeight+c.siblingGap-range.min);
            });
            placed.push({branch,shift});
            branch.ranges.forEach((range,depth)=>{
                const next={min:range.min+shift,max:range.max+shift};
                ranges[depth]=ranges[depth]?{min:Math.min(ranges[depth].min,next.min),max:Math.max(ranges[depth].max,next.max)}:next;
            });
        }
        const center=placed.length?(placed[0].shift+placed.at(-1).shift)/2:0;
        const positions=[{id,depth:0,lane:0}];
        for(const {branch,shift}of placed)for(const p of branch.positions)positions.push({...p,depth:p.depth+1,lane:p.lane+shift-center});
        return {positions,ranges:[{min:0,max:0},...ranges.map(r=>({min:r.min-center,max:r.max-center}))]};
    }
    const branches=children.get(root);
    // Recipes grow to the right; workshop/logistics upgrades stay close on the
    // left instead of being pushed away by a much larger recipe subtree.
    const recipes=branches.filter(id=>byId.get(id).recipe&&!id.startsWith('network-'));
    const support=branches.filter(id=>!recipes.includes(id));
    for(const side of [-1,1]){
        const list=recipes.length&&support.length?(side===1?recipes:support):branches.filter((_,index)=>index%2===(side===1?0:1));
        for(const p of pack(root,list).positions){
            nodes[p.id]={x:side*p.depth*(c.nodeWidth+c.rowGap),y:p.lane,width:c.nodeWidth,height:c.nodeHeight,depth:p.depth};
        }
    }
    const minX=Math.min(...Object.values(nodes).map(n=>n.x)),minY=Math.min(...Object.values(nodes).map(n=>n.y));
    for(const n of Object.values(nodes)){n.x+=c.padding-minX;n.y+=c.padding-minY;}
    const width=Math.max(...Object.values(nodes).map(n=>n.x+n.width))+c.padding;
    const height=Math.max(...Object.values(nodes).map(n=>n.y+n.height))+c.padding;
    const edges=technologies.filter(t=>t.id!==root).map(t=>({from:parents[t.id],to:t.id}));
    return {root,nodes,parents,children,edges,width,height};
}

export function researchAtlasPath(source,target){
    const right=target.x>source.x,x=source.x+(right?source.width:0),y=source.y+source.height/2;
    const endX=target.x+(right?0:target.width),endY=target.y+target.height/2,bend=(x+endX)/2;
    return `M ${x} ${y} H ${bend} V ${endY} H ${endX}`;
}

// Continue the chosen line even when the next investment is not affordable.
// Other prerequisite buttons remain available when a merge needs preparation.
export function nextIntendedResearch(purchased,researched,technologies=CRAFTING_RESEARCH){
    const done=new Set(researched),source=technologies.find(t=>t.id===purchased);
    if(!source)return null;
    const pending=technologies.filter(t=>!done.has(t.id));
    const direct=pending.filter(t=>t.requires.includes(purchased));
    const same=direct.filter(t=>family(t)===family(source));
    const candidates=same.length?same:direct.length?direct:pending.filter(t=>family(t)===family(source));
    const choices=candidates.length?candidates:pending;
    const missing=t=>t.requires.filter(id=>!done.has(id)).length;
    return [...choices].sort((a,b)=>missing(a)-missing(b)||(a.investmentLevel??a.level)-(b.investmentLevel??b.level)||a.id.localeCompare(b.id))[0]?.id??null;
}
