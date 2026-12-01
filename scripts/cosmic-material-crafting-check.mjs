import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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
const fixture=new CosmicSimulation();fixture.planets.venus.departments.fruit.value=500;fixture.money=1e14;
for(const p of departmentById.fruit.catalog)if(p.unlockLevel<=500)fixture.remember('fruit',p.id);fixture.workshop.unlock(false);
const saved=captureCosmicSave(fixture),output=await mkdtemp(join(tmpdir(),'cosmic-material-crafting-')),screenshots=[],layouts=[];
const screenshot=async name=>{const path=join(output,`${name}.png`),r=await send('Page.captureScreenshot',{format:'png'});await writeFile(path,Buffer.from(r.data,'base64'));screenshots.push(path);};
const click=async text=>evaluate(`(()=>{const b=[...document.querySelectorAll('#modal-body button')].find(b=>b.textContent===${JSON.stringify(text)}&&!b.disabled);if(!b)throw Error('Missing enabled button: '+${JSON.stringify(text)});b.click();})()`);
try{
 await send('Runtime.enable');await send('Page.enable');
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const save=${JSON.stringify(saved)};save.savedAt=Date.now();localStorage.setItem('cosmic-corporation-save-v1',JSON.stringify(save));localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true,intensity:'reduced',volume:0}));})()`});
 await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:base});
 await wait(`!!document.querySelector('[data-upgrade="value"] .buy-button')`);
 await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__craftingQA=this;return step.apply(this,args);};})()`);
 await wait('!!window.__craftingQA');await evaluate(`window.__craftingQA.step=()=>{};window.__s=window.__craftingQA.simulation;undefined`);
 assert.equal(await evaluate(`document.querySelector('[data-upgrade="value"] .buy-button').disabled`),true);
 for(const [width,height]of [[1920,1080],[1280,800]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await pause(180);
  await evaluate(`window.__craftingQA.ui.selectPlanet('venus');`);await screenshot(`planet-${width}x${height}`);
  const dock=await evaluate(`(()=>{const card=document.querySelector('[data-upgrade="value"]'),b=card.querySelector('.buy-button').getBoundingClientRect(),p=document.querySelector('#planet-panel').getBoundingClientRect();return {view:'planet',width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth,buttonInside:b.bottom<=p.bottom&&b.top>=p.top,verticalOverflow:document.querySelector('#planet-panel').scrollHeight>document.querySelector('#planet-panel').clientHeight+1,upgradeCards:document.querySelectorAll('.upgrade-unit').length};})()`);assert.equal(dock.overflow,false);assert.equal(dock.buttonInside,true);assert.equal(dock.verticalOverflow,false);assert.equal(dock.upgradeCards,2);layouts.push(dock);
  assert.equal(await evaluate(`document.querySelector('.buy-material-cost img').getAttribute('src')`),'./assets/products-v2/apple.png');
  assert.match(await evaluate(`document.querySelector('.buy-material-cost').textContent`),/3/);
  assert.equal(await evaluate(`document.querySelector('.materials-inspect').tagName`),'BUTTON');
  const icon=await evaluate(`(()=>{const r=document.querySelector('.production-product-icon').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...icon});await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...icon});
  await wait(`!!document.querySelector('.production-choice')`);await screenshot(`production-picker-${width}x${height}`);
  await evaluate(`document.querySelector('[data-production-product="product:fruit:apple"]').click()`);
  assert.equal(await evaluate(`window.__s.workshop.primaryProduct('venus').product.id`),'apple');
  assert.equal(await evaluate(`document.querySelector('.product-copy h3').textContent`),'Apple');
  assert.equal(await evaluate(`window.__s.productionPlan()[0].outputs[0].product.id`),'apple');
  await screenshot(`selected-apple-${width}x${height}`);
  await evaluate(`document.querySelector('.production-product-icon').click()`);await click('Follow newest discoveries');
  await evaluate(`document.querySelector('.materials-inspect').click()`);assert.ok(await evaluate(`!!document.querySelector('.crafting-bands')`));await evaluate(`document.querySelector('#modal-close').click()`);
  await evaluate(`window.__craftingQA.ui.selectPlanet(null);[...document.querySelectorAll('#planet-panel button')].find(b=>b.textContent==='Exports').click()`);
  assert.equal(await evaluate(`document.querySelectorAll('.crafting-export').length`),12);await wait(`[...document.querySelectorAll('.material-art img')].every(i=>i.complete&&i.naturalWidth>0)`);
  for(const view of ['exports','manufacturing']){
   if(view==='manufacturing')await click('Manufacturing');await pause(120);
   const layout=await evaluate(`(()=>{const b=document.querySelector('#modal-body'),r=document.querySelector('.crafting-panel').getBoundingClientRect();return {view:${JSON.stringify(view)},width:innerWidth,height:innerHeight,horizontalOverflow:b.scrollWidth>b.clientWidth+1,inside:r.left>=0&&r.right<=innerWidth,scrollY:window.scrollY,bodyScroll:b.scrollTop,modalTop:document.querySelector('.modal-window').getBoundingClientRect().top,headerTop:document.querySelector('.modal-window>header').getBoundingClientRect().top,dialogScroll:document.querySelector('.modal-window').scrollTop,recipes:document.querySelectorAll('.crafting-recipe').length};})()`);layouts.push(layout);assert.equal(layout.horizontalOverflow,false);assert.equal(layout.inside,true);if(view==='manufacturing')assert.equal(layout.recipes,1);await screenshot(`${view}-${width}x${height}`);
  }
  await evaluate(`document.querySelector('#modal-close').click()`);
 }
 await evaluate(`window.__s.planets.venus.departments.fruit.value=600;window.__craftingQA.ui.selectPlanet('venus')`);
 assert.equal(await evaluate(`document.querySelector('.buy-material-cost img').getAttribute('src')`),'./assets/products-v2/apple-juice.png');
 assert.match(await evaluate(`document.querySelector('.buy-material-cost').textContent`),/2/);await screenshot('crafted-requirement-icon');
 await evaluate(`window.__s.planets.venus.departments.fruit.value=500;window.__craftingQA.ui.update()`);
 // Configure through the real UI, deliver ingredients, and exercise repeat hold.
 await evaluate(`window.__craftingQA.ui.selectPlanet(null);[...document.querySelectorAll('#planet-panel button')].find(b=>b.textContent==='Exports').click()`);
 await evaluate(`(()=>{const pct=document.querySelector('input[aria-label="Apple production percent"]');pct.value=25;const policy=document.querySelector('select[aria-label="Apple autosell"]');policy.value='store';policy.dispatchEvent(new Event('change'));document.querySelector('input[aria-label="Apple production percent"]').value=25;})()`);await click('Apply production allocation');
 assert.equal(await evaluate(`window.__s.crafting.allocations.venus['product:fruit:apple']`),25);
 await evaluate(`window.__s.advance(300,{emitEvents:false});window.__craftingQA.ui.update()`);const inventory=await evaluate(`window.__s.crafting.inventory['product:fruit:apple'].quantity`);assert.ok(inventory>1);
 await click('Manufacturing');await click('Craft 1');assert.equal(await evaluate(`window.__s.crafting.queue[0].status`),'running');await evaluate(`window.__s.advance(20,{emitEvents:false});window.__craftingQA.ui.update()`);assert.equal(await evaluate(`window.__s.crafting.inventory['crafted:pressed-apple-juice'].quantity`),8);await screenshot('first-craft-completed');
 await evaluate(`document.querySelector('#modal-close').click();window.__craftingQA.ui.selectPlanet('venus');window.__s.crafting.inventory['product:fruit:apple']={quantity:15,value:150};window.__craftingQA.ui.update()`);
 const before=await evaluate(`({money:window.__s.money,level:window.__s.planets.venus.departments.fruit.value,cost:Array.from({length:5},(_,i)=>window.__s.upgradeCost('venus','fruit','level',500+i)).reduce((a,b)=>a+b,0)})`);
 const point=await evaluate(`(()=>{const r=document.querySelector('[data-upgrade="value"] .buy-button').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
 await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await pause(2200);await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});await pause(200);
 const after=await evaluate(`({money:window.__s.money,level:window.__s.planets.venus.departments.fruit.value,apple:window.__s.crafting.inventory['product:fruit:apple']?.quantity??0,disabled:document.querySelector('[data-upgrade="value"] .buy-button').disabled})`);assert.equal(after.level,before.level+5);assert.equal(after.apple,0);assert.equal(after.disabled,true);assert.ok(Math.abs(before.money-after.money-before.cost)<.1);await screenshot('hold-stopped-at-material-shortage');
 await evaluate(`window.__craftingQA.save()`);assert.equal(await evaluate(`JSON.parse(localStorage.getItem('cosmic-corporation-save-v1')).state.crafting.inventory['crafted:pressed-apple-juice'].quantity`),8);
 // Later recipes remain readable; actual saves validate rather than loading invalid UI-only data.
 await evaluate(`(()=>{const s=window.__s;s.planets.venus.departments.fruit.value=1000;window.__craftingQA.ui.selectPlanet(null);[...document.querySelectorAll('#planet-panel button')].find(b=>b.textContent==='Manufacturing').click();})()`);assert.equal(await evaluate(`document.querySelectorAll('.crafting-recipe').length`),10);await screenshot('all-ten-recipes');assert.deepEqual(errors,[]);
 const result={layouts,hold:{before,after},screenshots,errors};await writeFile('MATERIAL_CRAFTING_BROWSER.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{ws.close();await fetch(`${endpoint}/json/close/${page.id}`);}
