import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {addMaterial} from '../src/cosmic/craftingInventory.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave} from '../src/cosmic/save.js';
import {departmentById} from '../src/cosmic/data.js';
const base='http://127.0.0.1:8091',endpoint='http://127.0.0.1:9229';
const page=await fetch(`${endpoint}/json/new?about:blank`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl),pending=new Map(),errors=[];let sequence=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const wait=async expression=>{for(let i=0;i<150;i++){if(await evaluate(expression))return;await pause(100);}throw Error(`Timed out: ${expression}`);};
const fixture=new CosmicSimulation();fixture.planets.venus.departments.fruit.value=600;fixture.money=1000;
for(const p of departmentById.fruit.catalog)if(p.unlockLevel<=600)fixture.remember('fruit',p.id);fixture.workshop.unlock(false);fixture.workshop.setPolicy('product:fruit:apple','store');addMaterial(fixture.crafting.inventory,'product:fruit:apple',20,200);addMaterial(fixture.crafting.inventory,'crafted:pressed-apple-juice',5,50);
const saved=captureCosmicSave(fixture),output=await mkdtemp(join(tmpdir(),'cosmic-inventory-')),screenshots=[],layouts=[];
const screenshot=async name=>{const path=join(output,`${name}.png`),r=await send('Page.captureScreenshot',{format:'png'});await writeFile(path,Buffer.from(r.data,'base64'));screenshots.push(path);};
try{
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const save=${JSON.stringify(saved)};save.savedAt=Date.now();localStorage.setItem('cosmic-corporation-save-v1',JSON.stringify(save));localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true,intensity:'reduced',volume:0}));})()`});
 await send('Page.navigate',{url:base});await wait(`!!document.querySelector('[data-upgrade="value"] .buy-button')`);
 await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__inventoryQA=this;return step.apply(this,args);};})()`);
 await wait('!!window.__inventoryQA');await evaluate(`window.__inventoryQA.step=()=>{};window.__s=window.__inventoryQA.simulation;window.__inventoryQA.ui.selectPlanet(null);[...document.querySelectorAll('#planet-panel button')].find(b=>b.textContent==='Inventory').click();undefined`);
 assert.ok(await evaluate(`document.querySelectorAll('.inventory-item').length>12`));assert.equal(await evaluate(`document.querySelector('input[aria-label="Autosell all products and crafted materials"]').indeterminate`),true);
 const apple='product:fruit:apple',juice='crafted:pressed-apple-juice';
 await evaluate(`document.querySelector('[data-inventory-product="${apple}"] input[type=checkbox]').click();window.__s.advance(1,{emitEvents:false});window.__inventoryQA.ui.update()`);assert.equal(await evaluate('window.__s.money'),1200);assert.equal(await evaluate(`window.__s.crafting.inventory['${apple}']?.quantity??0`),0);
 await evaluate(`window.__s.advance(1,{emitEvents:false});window.__inventoryQA.ui.update()`);assert.equal(await evaluate('window.__s.money'),1200);
 await evaluate(`document.querySelector('input[aria-label="Autosell all products and crafted materials"]').click();window.__s.advance(1,{emitEvents:false});window.__inventoryQA.ui.update()`);assert.equal(await evaluate('window.__s.money'),1250);assert.equal(await evaluate(`Object.keys(window.__s.crafting.inventory).length`),0);
 await evaluate(`document.querySelector('input[aria-label="Autosell all products and crafted materials"]').click();window.__s.workshop.selectProduct('venus','${apple}');window.__s.advance(300,{emitEvents:false});window.__s.workshop.enqueue('${juice}',1);window.__s.advance(20,{emitEvents:false});window.__inventoryQA.ui.update()`);
 assert.equal(await evaluate('window.__s.money'),1250);assert.equal(await evaluate('window.__s.crafting.autosellDefault'),false);assert.ok(await evaluate(`window.__s.crafting.inventory['${apple}'].quantity>0`));assert.equal(await evaluate(`window.__s.crafting.inventory['${juice}'].quantity`),8);
 for(const [width,height]of [[1920,1080],[1280,800]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await pause(150);
  const layout=await evaluate(`(()=>{const body=document.querySelector('#modal-body'),master=document.querySelector('input[aria-label="Autosell all products and crafted materials"]'),p=document.querySelector('.corporate-inventory').getBoundingClientRect();return {width:innerWidth,height:innerHeight,horizontalOverflow:body.scrollWidth>body.clientWidth+1,inside:p.left>=0&&p.right<=innerWidth,items:document.querySelectorAll('.inventory-item').length,masterChecked:master.checked,mixed:master.indeterminate};})()`);assert.equal(layout.horizontalOverflow,false);assert.equal(layout.inside,true);assert.equal(layout.masterChecked,false);assert.equal(layout.mixed,false);layouts.push(layout);await screenshot(`inventory-${width}x${height}`);
 }
 await evaluate(`document.querySelector('[data-inventory-product="${juice}"] input[type=checkbox]').click()`);assert.equal(await evaluate(`document.querySelector('input[aria-label="Autosell all products and crafted materials"]').indeterminate`),true);
 await evaluate(`(()=>{const search=document.querySelector('input[aria-label="Search inventory"]');search.value='Apple';search.dispatchEvent(new Event('input'));const type=document.querySelector('select[aria-label="Inventory product type"]');type.value='crafted';type.dispatchEvent(new Event('change'));})()`);assert.equal(await evaluate(`document.querySelectorAll('.inventory-item').length`),1);
 await evaluate(`window.__s.workshop.enqueue('${juice}',1);window.__inventoryQA.ui.update();window.__s.advance(20,{emitEvents:false});window.__inventoryQA.ui.update()`);assert.equal(await evaluate(`document.querySelector('input[aria-label="Search inventory"]').value`),'Apple');assert.equal(await evaluate(`document.querySelector('select[aria-label="Inventory product type"]').value`),'crafted');
 await evaluate(`document.querySelector('input[aria-label="Autosell all products and crafted materials"]').click()`);assert.equal(await evaluate(`window.__s.workshop.policy('product:fruit:banana').mode`),'sell');assert.equal(await evaluate(`window.__s.workshop.policy('crafted:berry-compote-pilot').mode`),'sell');assert.equal(await evaluate(`document.querySelector('input[aria-label="Autosell all products and crafted materials"]').indeterminate`),false);
 await evaluate(`window.__s.advance(1,{emitEvents:false});window.__inventoryQA.ui.update();window.__inventoryQA.save()`);assert.equal(await evaluate(`JSON.parse(localStorage.getItem('cosmic-corporation-save-v1')).state.crafting.autosellDefault`),true);
 assert.deepEqual(errors,[]);const result={layouts,individualSales:200,craftedSales:50,storedCraftOutput:8,masterAppliesBeyondFilters:true,settingsSaved:true,screenshots,errors};await writeFile('INVENTORY_VERIFICATION.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{ws.close();await fetch(`${endpoint}/json/close/${page.id}`);}
