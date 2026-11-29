// Dedicated QA profile only; never attach this to the player's browser.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {FEEL} from '../src/cosmic/feelTuning.js';
const base=process.env.COSMIC_QA_BASE??'http://localhost:8087';
const tab=await fetch(`http://localhost:9223/json/new?${base}`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(tab.webSocketDebuggerUrl),pending=new Map(),errors=[];
let id=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const results={};
try {
    await send('Runtime.enable');await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');localStorage.setItem('cosmic-presentation',JSON.stringify({intensity:'normal',shake:true,muted:true,volume:0}));`});
    await send('Page.navigate',{url:base});await pause(2500);
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__upgradeQA=this;return step.apply(this,args);};})()`);
    for(let i=0;i<30&&!await evaluate('!!window.__upgradeQA');i++)await pause(100);
    await evaluate(`(()=>{const s=window.__upgradeQA;s.__shakes=[];s.__pixels=[];s.cameras.main.on('camerashakestart',(_,effect,duration)=>s.__shakes.push(duration));s.game.events.on('postrender',()=>{const c=s.cameras.main,e=c.shakeEffect;if(e.isRunning)s.__pixels.push(Math.hypot(e._offsetX,e._offsetY)*c.zoom/(s.scale.width/s.game.canvas.getBoundingClientRect().width));});window.prepareUpgradeQA=(shake=true,intensity='normal')=>{const p=s.simulation.planets.venus;s.simulation.money=1e9;p.departments.fruit.value=25;p.transport=2;p.engine=1;s.ui.settings.shake=shake;s.ui.settings.intensity=intensity;s.resetFeedback();s.ui.selectPlanet('venus');s.__shakes=[];s.__pixels=[];};})()`);
    await evaluate(`prepareUpgradeQA();document.querySelector('[data-upgrade="transport"] .buy-button').click()`);
    await pause(150);
    results.engine=await evaluate(`(()=>{const s=window.__upgradeQA;return{shakes:[...s.__shakes],pixels:Math.max(...s.__pixels),pending:s.upgradeShakes.pending,visible:!document.querySelector('.engine-controls').hidden};})()`);
    assert.deepEqual(results.engine.shakes,[FEEL.product.shake]);assert.ok(results.engine.pixels>.3);assert.equal(results.engine.pending,1);assert.equal(results.engine.visible,true);
    await pause(400);
    await evaluate(`document.querySelector('[data-upgrade="transport"] .buy-button').click();window.__upgradeQA.ui.selectPlanet('venus');window.__upgradeQA.ui.update();`);
    assert.equal(await evaluate(`window.__upgradeQA.__shakes.length`),1,'Ordinary purchases and reopening the panel must not replay the unlock shake');
    for(const [name,shake,intensity] of [['disabled',false,'normal'],['reduced',true,'reduced']]) {
        await evaluate(`prepareUpgradeQA(${shake},'${intensity}');document.querySelector('[data-upgrade="transport"] .buy-button').click()`);
        await pause(100);
        results[name]=await evaluate(`[...window.__upgradeQA.__shakes]`);assert.deepEqual(results[name],[]);
    }
    assert.deepEqual(errors,[]);results.errors=errors;
    await send('Page.navigate',{url:'about:blank'});
    await writeFile('art/qa/juice/upgrade-unlock-results.json',JSON.stringify(results,null,2));
    console.log(JSON.stringify(results,null,2));
} finally {ws.close();await fetch(`http://localhost:9223/json/close/${tab.id}`);}
