// Runs only in a dedicated QA Chrome profile, never a player's browser/save.
import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave} from '../src/cosmic/save.js';
import {research} from '../src/cosmic/data.js';
const expectedEdges=research.reduce((n,tech)=>n+tech.requires.length,0);
const base=process.env.COSMIC_RESEARCH_QA_BASE??'http://127.0.0.1:8091';
const endpoint=process.env.COSMIC_RESEARCH_QA_CDP??'http://127.0.0.1:9227';
const page=await fetch(`${endpoint}/json/new?about:blank`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl),pending=new Map(),errors=[];let sequence=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const wait=async expression=>{for(let i=0;i<80;i++){if(await evaluate(expression))return;await pause(100);}throw Error(`Timed out: ${expression}`);};
const fixture=new CosmicSimulation();fixture.money=1e8;const saved=captureCosmicSave(fixture);
const output=await mkdtemp(join(tmpdir(),'cosmic-research-tree-')),screenshots=[],layouts=[];
const screenshot=async name=>{const path=join(output,`${name}.png`),r=await send('Page.captureScreenshot',{format:'png'});await writeFile(path,Buffer.from(r.data,'base64'));screenshots.push(path);};
try {
    await send('Runtime.enable');await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const save=${JSON.stringify(saved)};save.savedAt=Date.now();localStorage.setItem('cosmic-corporation-save-v1',JSON.stringify(save));localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true,intensity:'reduced',volume:0}));})()`});
    await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:base});await wait(`!!document.querySelector('[data-upgrade="value"] button')`);
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__researchQA=this;return step.apply(this,args);};})()`);
    await wait('!!window.__researchQA');await evaluate(`window.__researchQA.step=()=>{};document.querySelector('#research-open').click()`);
    await wait(`document.querySelectorAll('.research-edge[d]').length===${expectedEdges}`);
    for(const [width,height] of [[1920,1080],[1280,800],[900,700]]) {
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await pause(160);
        const layout=await evaluate(`(()=>{const body=document.querySelector('#modal-body'),cards=[...document.querySelectorAll('.research-tree-node')],rects=cards.map(c=>c.getBoundingClientRect());return {width:innerWidth,height:innerHeight,count:cards.length,edges:document.querySelectorAll('.research-edge[d]').length,horizontalOverflow:body.scrollWidth>body.clientWidth+1,overlap:rects.some((a,i)=>rects.some((b,j)=>i<j&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)),enabled:cards.filter(c=>!c.querySelector('button').disabled).map(c=>c.dataset.research),minButtonHeight:Math.min(...cards.map(c=>c.querySelector('button').getBoundingClientRect().height)),minCardWidth:Math.min(...rects.map(r=>r.width))};})()`);
        assert.equal(layout.count,research.length);assert.equal(layout.edges,expectedEdges);assert.equal(layout.overlap,false);assert.equal(layout.horizontalOverflow,false);
        assert.deepEqual(layout.enabled,['production','capacity','charter']);assert.ok(layout.minButtonHeight>=38);assert.ok(layout.minCardWidth>=220);
        const crossings=await evaluate(`(()=>{const board=document.querySelector('.research-board').getBoundingClientRect(),cards=[...document.querySelectorAll('.research-tree-node')].map(c=>({id:c.dataset.research,r:c.getBoundingClientRect()})),bad=[];for(const path of document.querySelectorAll('.research-edge')){const length=path.getTotalLength();for(let at=5;at<length;at+=10){const p=path.getPointAtLength(at),x=p.x+board.left,y=p.y+board.top;const hit=cards.find(c=>c.id!==path.dataset.from&&c.id!==path.dataset.to&&x>c.r.left+2&&x<c.r.right-2&&y>c.r.top+2&&y<c.r.bottom-2);if(hit){bad.push(path.dataset.from+' -> '+path.dataset.to+' crosses '+hit.id);break;}}}return bad;})()`);
        assert.deepEqual(crossings,[]);layout.crossings=crossings;
        layouts.push(layout);await screenshot(`research-${width}x${height}`);
    }
    const before=await evaluate('window.__researchQA.simulation.money');
    const price=await evaluate(`window.__researchQA.simulation.researchOffer('production').cost`);
    await evaluate(`document.querySelector('[data-research="production"] button').click()`);
    const after=await evaluate(`({money:window.__researchQA.simulation.money,researched:window.__researchQA.simulation.researched,materials:!document.querySelector('[data-research="materials"] button').disabled,capacity:!document.querySelector('[data-research="capacity"] button').disabled,links:document.querySelectorAll('.research-edge.ready').length})`);
    assert.equal(before-after.money,price);assert.deepEqual(after.researched,['production']);assert.equal(after.materials,true);assert.equal(after.capacity,true);assert.ok(after.links>=1);
    await screenshot('research-after-purchase');
    await evaluate(`document.querySelector('[data-research-jump="infrastructure"]').click()`);await pause(100);
    assert.equal(await evaluate(`(()=>{const card=document.querySelector('[data-research="infrastructure"]').getBoundingClientRect(),body=document.querySelector('#modal-body').getBoundingClientRect();return card.top>=body.top&&card.top<body.bottom;})()`),true);
    await screenshot('research-space-jump');
    await evaluate(`document.querySelector('#modal-body').scrollTop=10000`);await pause(100);await screenshot('research-bottom');
    await evaluate(`document.querySelector('#modal-close').click();document.querySelector('#research-open').click()`);await pause(100);
    assert.equal(await evaluate(`document.querySelector('[data-research="production"] button').disabled`),true);
    assert.deepEqual(errors,[]);
    const result={layouts,after,screenshots,errors};await writeFile('RESEARCH_EXPANDED_BROWSER.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
} finally {ws.close();await fetch(`${endpoint}/json/close/${page.id}`);}
