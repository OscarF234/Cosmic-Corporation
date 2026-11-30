// Dedicated QA browser, isolated origin, no access to the player's save/profile.
import assert from 'node:assert/strict';
const base='http://127.0.0.1:8113';
const page=await fetch(`http://127.0.0.1:9223/json/new?${base}`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl),pending=new Map(),errors=[];let sequence=0;
ws.onmessage=({data})=>{
    const m=JSON.parse(data);
    if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);
};
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try {
    await send('Runtime.enable');await send('Page.enable');await send('Page.bringToFront');
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true}));`});
    await send('Page.navigate',{url:base});
    for(let i=0;i<100;i++){if(await evaluate(`!!document.querySelector('[data-upgrade="value"] button')`))break;await pause(100);}
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__overhaulQA=this;return step.apply(this,args);};})()`);
    for(let i=0;i<60;i++){if(await evaluate('!!window.__overhaulQA'))break;await pause(100);}
    const opening=await evaluate(`(()=>{const scene=window.__overhaulQA;scene.scene.pause();return {nodes:scene.nodes.size,upgrades:[...document.querySelectorAll('[data-upgrade]')].map(n=>n.dataset.upgrade),tabs:document.querySelectorAll('.department-tabs button').length,bulk:[...document.querySelectorAll('.bulk-controls button')].map(b=>({label:b.textContent,hidden:b.hidden}))};})()`);
    assert.equal(opening.nodes,31);assert.deepEqual(opening.upgrades,['value','speed','transport']);assert.equal(opening.tabs,1);assert.ok(opening.bulk.every(b=>!b.hidden));
    const lifecycle=await evaluate(`(()=>{const s=window.__overhaulQA.simulation;s.advance(10-s.elapsed);const first=s.planets.venus.ships[0],atDelivery={state:first.state,items:first.items.length,earned:s.stats.earned};s.money=100000;s.buyUpgrade('venus',null,'fleet');s.advance(1);return {atDelivery,states:s.planets.venus.ships.map(ship=>ship.state),uniqueIds:new Set(s.planets.venus.ships.map(ship=>ship.id)).size};})()`);
    assert.equal(lifecycle.atDelivery.state,'returning');assert.equal(lifecycle.atDelivery.items,0);assert.ok(lifecycle.atDelivery.earned>0);assert.deepEqual(lifecycle.states,['returning','outbound']);assert.equal(lifecycle.uniqueIds,2);
    const late=await evaluate(`(async()=>{const scene=window.__overhaulQA,s=scene.simulation;const {planets}=await import('/src/cosmic/data.js');const {captureCosmicSave,restoreCosmicSave,validateCosmicSave}=await import('/src/cosmic/save.js');s.money=1e30;s.researched=['production','capacity','charter','drives','catalog','materials','infrastructure','curvature'];for(const world of planets){if(!s.planets[world.id].owned)s.buyPlanet(world.id);if(s.planets[world.id].owned)for(let i=0;i<3;i++)s.buyUpgrade(world.id,world.department,'level',100);}scene.ui.selectPlanet('oddity');scene.ui.update();const file=captureCosmicSave(s);validateCosmicSave(file);const before=JSON.stringify(s.capture());restoreCosmicSave(s,file,file.savedAt);return {worlds:Object.values(s.planets).filter(p=>p.owned).length,unchanged:before===JSON.stringify(s.capture()),title:document.querySelector('.planet-title h2').textContent,industry:document.querySelector('.department-tabs button').textContent,pending:document.querySelector('.art-source').textContent,imageVisible:document.querySelector('.product-hero img').style.visibility,stock:s.report('oddity').waiting};})()`);
    assert.equal(late.worlds,30);assert.equal(late.unchanged,true);assert.equal(late.title,'Paradoxia');assert.equal(late.industry,'Cosmic Oddities');assert.equal(late.pending,'ILLUSTRATION PENDING');assert.equal(late.imageVisible,'hidden');
    await evaluate(`document.querySelector('#research-open').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('.research-list li').length`),10);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({opening,lifecycle,late,errors},null,2));
} finally {ws.close();await fetch(`http://127.0.0.1:9223/json/close/${page.id}`);}
