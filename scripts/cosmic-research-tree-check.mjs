// Runs only in a dedicated QA Chrome profile, never a player's browser/save.
﻿import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave} from '../src/cosmic/save.js';
const base=process.env.COSMIC_RESEARCH_QA_BASE??'http://127.0.0.1:8091';
const endpoint=process.env.COSMIC_RESEARCH_QA_CDP??'http://127.0.0.1:9227';
const page=await fetch(`${endpoint}/json/new?about:blank`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl),pending=new Map(),errors=[];let sequence=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const wait=async expression=>{for(let i=0;i<150;i++){if(await evaluate(expression))return;await pause(100);}throw Error(`Timed out: ${expression}`);};
const fixture=new CosmicSimulation();fixture.planets.venus.departments.fruit.value=4800;fixture.workshop.unlock(false);fixture.money=1e100;
fixture.crafting.researched=['recipe-puree','recipe-compote','recipe-preserve','craft-speed-1','craft-station-2'];
for(const id of ['crafted:pressed-apple-juice','crafted:strawberry-puree','crafted:berry-compote-pilot','crafted:fruit-preserve']){fixture.workshop.setPolicy(id,'store');addMaterial(fixture.crafting.inventory,id,64,640);}
const saved=captureCosmicSave(fixture),output=await mkdtemp(join(tmpdir(),'cosmic-research-tree-')),layouts=[];
const screenshot=async name=>{const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(output,name+'.png'),Buffer.from(shot.data,'base64'));};
try{
 await send('Runtime.enable');await send('Page.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const save=${JSON.stringify(saved)};save.savedAt=Date.now();localStorage.setItem('cosmic-corporation-save-v1',JSON.stringify(save));localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true,intensity:'reduced',volume:0}));})()`});
 await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:base});await wait(`!!document.querySelector('#research-open')`);
 await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__treeQA=this;return step.apply(this,args);};})()`);
 await wait('!!window.__treeQA');await evaluate(`window.__treeQA.step=()=>{};window.__s=window.__treeQA.simulation;document.querySelector('#research-open').click();undefined`);
 await wait(`document.querySelector('.workshop-tree-edge')?.getAttribute('d')`);
 for(const [width,height]of [[1920,1080],[1280,800]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await pause(200);
  await evaluate(`document.querySelector('#modal-body').scrollTop=0`);
  const layout=await evaluate(`(()=>{const body=document.querySelector('#modal-body'),board=document.querySelector('.workshop-tree-board'),inspector=document.querySelector('.workshop-tree-inspector'),r=inspector.getBoundingClientRect(),viewport=document.querySelector('.workshop-tree-viewport');return {width:innerWidth,height:innerHeight,nodes:document.querySelectorAll('.workshop-tech').length,edges:document.querySelectorAll('.workshop-tree-edge').length,drawnEdges:[...document.querySelectorAll('.workshop-tree-edge')].every(p=>p.getAttribute('d')&&p.getTotalLength()>0),horizontalOverflow:body.scrollWidth>body.clientWidth+1,boardOverflow:viewport.scrollWidth>viewport.clientWidth+1,inspectorVisible:r.top>=0&&r.bottom<=innerHeight,selected:document.querySelector('.workshop-tech.selected').dataset.workshopResearch};})()`);
  assert.equal(layout.nodes,15);assert.equal(layout.drawnEdges,true);assert.equal(layout.horizontalOverflow,false);assert.equal(layout.boardOverflow,false);assert.equal(layout.inspectorVisible,true);layouts.push(layout);await screenshot('tree-'+width+'x'+height);
  await evaluate(`document.querySelector('#modal-body').scrollTop=document.querySelector('#modal-body').scrollHeight`);
  assert.equal(await evaluate(`(()=>{const node=document.querySelector('[data-workshop-research="recipe-crate"]').getBoundingClientRect(),inspector=document.querySelector('.workshop-tree-inspector').getBoundingClientRect();return node.top>=document.querySelector('#modal-body').getBoundingClientRect().top&&node.bottom<=inspector.top;})()`),true);
  await screenshot('tree-bottom-'+width+'x'+height);
 }
 const edges=await evaluate(`[...document.querySelectorAll('.workshop-tree-edge')].map(p=>({from:p.dataset.from,to:p.dataset.to}))`);
 const expected=await evaluate(`(async()=>{const {craftingTreeEdges}=await import('/src/cosmic/craftingResearchLayout.js');return craftingTreeEdges();})()`);assert.deepEqual(edges,expected);
 await evaluate(`document.querySelector('[data-workshop-research="recipe-crate"]').click()`);assert.equal(await evaluate(`document.querySelectorAll('.workshop-parent-links button').length`),3);assert.equal(await evaluate(`document.querySelector('.workshop-tree-inspector .research-buy').disabled`),true);
 assert.equal(await evaluate(`document.querySelectorAll('.workshop-tree-edge.highlighted[data-to="recipe-crate"]').length`),3);
 await screenshot('crate-prerequisites');
 await evaluate(`document.querySelector('[data-research-parent="recipe-rainbow"]').click()`);assert.equal(await evaluate(`document.querySelector('.workshop-tech.selected').dataset.workshopResearch`),'recipe-rainbow');
 await evaluate(`document.querySelector('[data-workshop-research="recipe-smoothie"]').click()`);
 await evaluate(`window.__ingredientImage=document.querySelector('.workshop-tree-inspector .workshop-tech-item img');window.__treeQA.ui.update();undefined`);assert.equal(await evaluate(`window.__ingredientImage===document.querySelector('.workshop-tree-inspector .workshop-tech-item img')`),true);
 const quote=await evaluate(`window.__s.workshop.researchOffer('recipe-smoothie')`);
 await evaluate(`window.__s.money=window.__s.workshop.researchOffer('recipe-smoothie').cost;window.__treeQA.ui.update();document.querySelector('.workshop-tree-inspector .research-buy').click();undefined`);
 assert.equal(await evaluate(`window.__s.money`),0);assert.equal(await evaluate(`window.__s.crafting.inventory['crafted:pressed-apple-juice'].quantity`),32);assert.equal(await evaluate(`window.__s.workshop.researchComplete('recipe-smoothie')`),true);assert.equal(await evaluate(`document.querySelector('[data-workshop-research="recipe-smoothie"]').classList.contains('researched')`),true);
 assert.equal(await evaluate(`document.querySelectorAll('.workshop-tree-edge.complete[data-to="recipe-smoothie"]').length`),1);assert.equal(await evaluate(`document.querySelector('.workshop-tree-inspector .research-buy').disabled`),true);
 await evaluate(`document.querySelector('#modal-close').click();document.querySelector('#research-open').click();window.__treeQA.save();undefined`);
 assert.equal(await evaluate(`JSON.parse(localStorage.getItem('cosmic-corporation-save-v1')).state.crafting.researched.includes('recipe-smoothie')`),true);assert.deepEqual(errors,[]);
 const result={layouts,actualPrerequisiteEdges:edges.length,mergePrerequisites:3,exactCashSpent:quote.cost,juiceSpent:32,parentsNavigable:true,purchaseSaved:true,screenshots:output,errors};await writeFile('CRAFTING_RESEARCH_TREE_BROWSER.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{ws.close();await fetch(`${endpoint}/json/close/${page.id}`);}
