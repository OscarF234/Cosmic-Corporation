import test from 'node:test';
import assert from 'node:assert/strict';
import {CRAFTING_RESEARCH as technologies} from '../src/cosmic/craftingResearch.js';
import {craftingTreeEdges} from '../src/cosmic/craftingResearchLayout.js';
import {createResearchAtlas,researchAtlasPath,nextIntendedResearch,RESEARCH_START,RESEARCH_ATLAS} from '../src/cosmic/researchAtlas.js';
import {ResearchTreeCamera} from '../src/cosmic/researchTreeCamera.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';

const tree=createResearchAtlas();
const points=path=>{let x,y;return [...path.matchAll(/([MVH]) ([\d.-]+)(?: ([\d.-]+))?/g)].map(([,op,a,b])=>{if(op==='M'){x=+a;y=+b;}else if(op==='V')y=+a;else x=+a;return {x,y};});};
const segments=edge=>{const p=points(researchAtlasPath(tree.nodes[edge.from],tree.nodes[edge.to]));return p.slice(1).map((b,i)=>({a:p[i],b}));};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);

test('one unified tree contains every upgrade once and uses only real prerequisites',()=>{
    assert.equal(Object.keys(tree.nodes).length,technologies.length);
    assert.equal(tree.edges.length,technologies.length-1);
    assert.equal(tree.root,RESEARCH_START);
    assert.ok(tree.edges.length<craftingTreeEdges().length);
    for(const tech of technologies){
        if(tech.id===tree.root){assert.equal(tree.edges.some(e=>e.to===tech.id),false);continue;}
        const edge=tree.edges.filter(e=>e.to===tech.id);assert.equal(edge.length,1);
        assert.ok(tech.requires.includes(edge[0].from));
        assert.ok(tree.nodes[edge[0].from].depth<tree.nodes[tech.id].depth);
    }
});

test('square nodes form compact branches on both sides of the centered starting recipe',()=>{
    assert.ok(RESEARCH_ATLAS.siblingGap<32&&RESEARCH_ATLAS.rowGap<64);
    assert.ok(tree.width<4000,'The previous tree was nearly 9000px wide');
    for(const n of Object.values(tree.nodes))assert.equal(n.width,n.height);
    const start=tree.nodes[tree.root],direct=tree.children.get(tree.root).map(id=>tree.nodes[id]);
    assert.ok(direct.some(n=>n.x<start.x)&&direct.some(n=>n.x>start.x));
    const camera=new ResearchTreeCamera(tree.width,tree.height);camera.resize(1000,500);camera.zoom=.75;camera.focus(start);
    near((start.x+start.width/2)*camera.zoom+camera.x,500);
    near((start.y+start.height/2)*camera.zoom+camera.y,250);
});

test('subtree lanes do not overlap cards or cross connectors from different parents',()=>{
    const entries=Object.entries(tree.nodes);
    for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
        const [aId,a]=entries[i],[bId,b]=entries[j];
        assert.equal(a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y,false,`${aId} overlaps ${bId}`);
    }
    for(const edge of tree.edges)for(const {a,b}of segments(edge))for(const [id,n]of entries){
        if(id===edge.from||id===edge.to)continue;
        const hit=a.x===b.x?a.x>n.x&&a.x<n.x+n.width&&Math.max(a.y,b.y)>n.y&&Math.min(a.y,b.y)<n.y+n.height
            :a.y>n.y&&a.y<n.y+n.height&&Math.max(a.x,b.x)>n.x&&Math.min(a.x,b.x)<n.x+n.width;
        assert.equal(hit,false,`${edge.from} → ${edge.to} crosses ${id}`);
    }
    for(let i=0;i<tree.edges.length;i++)for(let j=i+1;j<tree.edges.length;j++){
        const first=tree.edges[i],second=tree.edges[j];if(first.from===second.from)continue;
        for(const s of segments(first))for(const t of segments(second)){
            const [v,h]=s.a.x===s.b.x?[s,t]:[t,s];if(v.a.x!==v.b.x||h.a.y!==h.b.y)continue;
            assert.equal(v.a.x>Math.min(h.a.x,h.b.x)&&v.a.x<Math.max(h.a.x,h.b.x)&&h.a.y>Math.min(v.a.y,v.b.y)&&h.a.y<Math.max(v.a.y,v.b.y),false,`${first.to} crosses ${second.to}`);
        }
    }
});

test('buying research selects its next intended line without purchasing or skipping its requirements',()=>{
    const s=new CosmicSimulation();s.planets.venus.departments.fruit.value=1000;s.workshop.unlock(false);s.money=1e100;
    assert.equal(s.workshop.buyResearch('recipe-pressed-apple-juice'),true);
    const before=s.capture(),next=nextIntendedResearch('recipe-pressed-apple-juice',s.crafting.researched);
    assert.equal(next,'recipe-puree');assert.equal(s.workshop.researchOffer(next).canBuy,false,'Materials are still required');
    assert.deepEqual(s.capture(),before);
    assert.equal(nextIntendedResearch('recipe-puree',['recipe-pressed-apple-juice','recipe-puree']),'recipe-compote');
    assert.equal(nextIntendedResearch('craft-speed-1',['recipe-pressed-apple-juice','craft-speed-1']),'craft-speed-2');
    assert.equal(nextIntendedResearch('recipe-crate',technologies.map(t=>t.id)),null);
});

test('camera zoom preserves the pointer anchor and selected nodes remain reachable',()=>{
    const camera=new ResearchTreeCamera(tree.width,tree.height);camera.resize(1000,400);camera.focus(tree.nodes['recipe-crate']);
    const x=320,y=160,worldX=(x-camera.x)/camera.zoom,worldY=(y-camera.y)/camera.zoom;
    camera.zoomAt(1.2,x,y);near((x-camera.x)/camera.zoom,worldX);near((y-camera.y)/camera.zoom,worldY);
    const before=camera.x;camera.pan(40,-20);near(camera.x,before+40);
    camera.zoomAt(100);assert.equal(camera.zoom,1.5);camera.zoomAt(.001);assert.equal(camera.zoom,.2);
    for(const node of Object.values(tree.nodes)){
        camera.focus(node);const cx=(node.x+node.width/2)*camera.zoom+camera.x,cy=(node.y+node.height/2)*camera.zoom+camera.y;
        assert.ok(cx>=0&&cx<=1000&&cy>=0&&cy<=400);
    }
});
