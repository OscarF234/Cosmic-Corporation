import test from 'node:test';
import assert from 'node:assert/strict';
import {CRAFTING_RESEARCH} from '../src/cosmic/craftingResearch.js';
import {CRAFTING_TREE_LAYOUT as layout,WORKSHOP_ROOT,craftingTreeEdges,craftingTreePath} from '../src/cosmic/craftingResearchLayout.js';

test('the tree draws every real prerequisite once, including branches with multiple parents',()=>{
    const edges=craftingTreeEdges();
    assert.equal(new Set(edges.map(e=>`${e.from}:${e.to}`)).size,edges.length);
    for(const tech of CRAFTING_RESEARCH){
        assert.deepEqual(edges.filter(e=>e.to===tech.id).map(e=>e.from),tech.requires.length?tech.requires:[WORKSHOP_ROOT]);
    }
    assert.equal(edges.filter(e=>e.to==='recipe-crate').length,3);
    assert.equal(edges.filter(e=>e.to==='recipe-rainbow').length,3);
});

test('every research has one distinct position and all branches point down towards their children',()=>{
    const ids=[WORKSHOP_ROOT,...CRAFTING_RESEARCH.map(t=>t.id)];
    assert.equal(new Set(ids.map(id=>`${layout[id].row}:${layout[id].column}`)).size,ids.length);
    for(const id of ids){assert.ok(layout[id].row>=1&&layout[id].column>=1&&layout[id].column<=5);}
    for(const {from,to} of craftingTreeEdges())assert.ok(layout[from].row<layout[to].row,`${from} -> ${to}`);
});

test('connector routes avoid intermediate nodes and terminate on separate merge ports',()=>{
    const width=172,height=108,gap=26,rowGap=52,edges=craftingTreeEdges();
    const boxes=Object.fromEntries(Object.entries(layout).map(([id,p])=>[id,{x:(p.column-1)*(width+gap),y:(p.row-1)*(height+rowGap),width,height}]));
    const points=d=>{let x,y;const result=[];for(const [,op,a,b] of d.matchAll(/([MVH]) ([\d.-]+)(?: ([\d.-]+))?/g)){
        if(op==='M'){x=Number(a);y=Number(b);}else if(op==='V')y=Number(a);else x=Number(a);result.push({x,y});
    }return result;};
    for(const {from,to} of edges){
        const incoming=edges.filter(e=>e.to===to),index=incoming.findIndex(e=>e.from===from);
        const path=craftingTreePath(boxes[from],boxes[to],{long:layout[to].row-layout[from].row>1,gap,input:index,inputs:incoming.length}),route=points(path);
        assert.equal(route[0].y,boxes[from].y+height);assert.equal(route.at(-1).y,boxes[to].y);
        for(const [id,box] of Object.entries(boxes))if(id!==from&&id!==to)for(let i=1;i<route.length;i++){
            const a=route[i-1],b=route[i];
            const intersects=a.x===b.x?a.x>box.x&&a.x<box.x+width&&Math.max(a.y,b.y)>box.y&&Math.min(a.y,b.y)<box.y+height
                :a.y>box.y&&a.y<box.y+height&&Math.max(a.x,b.x)>box.x&&Math.min(a.x,b.x)<box.x+width;
            assert.equal(intersects,false,`${from} -> ${to} crosses ${id}`);
        }
    }
    const destinations=edges.filter(e=>e.to==='recipe-crate').map((edge,index)=>points(craftingTreePath(boxes[edge.from],boxes[edge.to],{input:index,inputs:3})).at(-1).x);
    assert.equal(new Set(destinations).size,3);
});
