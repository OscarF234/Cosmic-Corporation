// Real app/UI in an isolated QA Chrome profile. Never use a player's browser.
import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave} from '../src/cosmic/save.js';
import {departmentById,planets,research} from '../src/cosmic/data.js';
import {ownWorld} from '../tests/helpers/cosmic-fixtures.js';
const base=process.env.COSMIC_MANUFACTURING_QA_BASE??'http://127.0.0.1:8091';
const endpoint=process.env.COSMIC_MANUFACTURING_QA_CDP??'http://127.0.0.1:9229';
const page=await fetch(`${endpoint}/json/new?about:blank`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl),pending=new Map(),errors=[];let sequence=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const wait=async expression=>{for(let i=0;i<100;i++){if(await evaluate(expression))return;await pause(100);}throw Error(`Timed out: ${expression}`);};
import {RECIPE_BY_ID} from '../src/cosmic/manufacturingRecipes.js';
import {UNIVERSE1 as U} from '../src/cosmic/universe1Config.js';
const fixture=new CosmicSimulation();
for(const world of planets.filter(p=>!p.hidden)){ownWorld(fixture,world.id);fixture.planets[world.id].departments[world.department].value=1050;for(const p of departmentById[world.department].catalog)if(p.unlockLevel<=1050)fixture.remember(world.department,p.id);}
fixture.factory.ensureUnlocked(false);fixture.manufacturing.fulfilled=100;fixture.manufacturing.crafted=1000;fixture.evaluateQuests();fixture.factory.tick();fixture.manufacturing.tokens=30;fixture.money=1e180;
const saved=captureCosmicSave(fixture),output=await mkdtemp(join(tmpdir(),'cosmic-universe1-')),screenshots=[],layouts=[];
const screenshot=async name=>{const path=join(output,`${name}.png`),r=await send('Page.captureScreenshot',{format:'png'});await writeFile(path,Buffer.from(r.data,'base64'));screenshots.push(path);};
try{
    await send('Runtime.enable');await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const s=${JSON.stringify(saved)};s.savedAt=Date.now();localStorage.setItem('cosmic-corporation-save-v1',JSON.stringify(s));localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true,intensity:'normal',shake:true,volume:0}));})()`});
    await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:base});
    await wait(`!!document.querySelector('#corporate-tokens')`);
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__universeQA=this;return step.apply(this,args);};})()`);
    await wait('!!window.__universeQA');await evaluate(`window.__universeQA.step=()=>{};window.__universeQA.ui.update()`);
    assert.equal(await evaluate(`Object.keys(window.__universeQA.simulation.planets).length`),10);
    assert.equal(await evaluate(`document.querySelector('#corporate-tokens').textContent`),'30 Corporate Tokens');
    for(const [width,height] of [[1920,1080],[1280,800]]){
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
        await evaluate(`document.querySelector('#corporate-tokens').click()`);await pause(100);
        assert.equal(await evaluate(`document.querySelectorAll('.hidden-world-card').length`),4);
        assert.equal(await evaluate(`document.querySelectorAll('.hidden-world-card .is-mystery').length`),4);
        assert.equal(await evaluate(`document.querySelectorAll('.hidden-world-card button:not(:disabled)').length`),1);
        const layout=await evaluate(`(()=>{const body=document.querySelector('#modal-body');return {width:innerWidth,height:innerHeight,overflow:body.scrollWidth>body.clientWidth+1};})()`);assert.equal(layout.overflow,false);layouts.push(layout);await screenshot(`hidden-worlds-${width}x${height}`);
        await evaluate(`document.querySelector('#modal-close').click()`);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const reveals=[];
    for(const [index,world] of U.hidden.entries()){
        if(index){const previous=U.hidden[index-1];await evaluate(`(()=>{const scene=window.__universeQA,s=scene.simulation;s.money=1e280;while(s.planets[${JSON.stringify(previous.id)}].departments[${JSON.stringify(previous.department)}].value<${world.previousLevel})s.buyUpgrade(${JSON.stringify(previous.id)},${JSON.stringify(previous.department)},'level');s.manufacturing.tokens=${world.tokens};s.drainEvents();scene.ui.update();})()`);}
        if(world.recipe){
            // Exercise a real showcase craft with explicitly seeded QA stock;
            // economic simulations collect these ingredients through shipping.
            const recipe=RECIPE_BY_ID[world.recipe];
            await evaluate(`(()=>{const scene=window.__universeQA,s=scene.simulation,r=${JSON.stringify(recipe)};for(const i of r.ingredients)s.manufacturing.inventory[i.id]={quantity:i.quantity,value:i.quantity};if(!s.factory.enqueue(r.id,1))throw Error('Showcase enqueue failed');s.advance(r.seconds,{emitEvents:false});s.drainEvents();scene.ui.update();})()`);
        }
        // Fixtures max a planet instantly; isolate each reveal from the previous
        // completion shake (real progression normally separates them by hours).
        await evaluate(`window.__universeQA.cameras.main.shakeEffect.reset();document.querySelector('#corporate-tokens').click();document.querySelector('[data-hidden-world="${world.id}"] button').click()`);
        assert.equal(await evaluate(`window.__universeQA.simulation.planets[${JSON.stringify(world.id)}].owned`),true);
        assert.equal(await evaluate('window.__universeQA.simulation.manufacturing.tokens'),0);
        const shake=await evaluate(`window.__universeQA.cameras.main.shakeEffect.unlockKind`);assert.equal(shake,`hidden${world.revealRank}`);reveals.push(shake);
        assert.equal(await evaluate(`document.querySelector('#discovery strong').textContent`),world.name);
        await pause(140);await screenshot(`unlock-${world.name}`);
        await evaluate(`(()=>{const scene=window.__universeQA,s=scene.simulation;s.money=1e280;s.buyUpgrade(${JSON.stringify(world.id)},${JSON.stringify(world.department)},'level','max');scene.ui.processEvents(s.drainEvents());scene.ui.update();})()`);
        if(index<3)assert.match(await evaluate(`document.querySelector('#discovery').textContent`),/HIDDEN PLANET COMPLETED/);
        // Let the stronger completion shake finish before testing a new reveal.
        await pause(750);
    }
    assert.equal(await evaluate(`window.__universeQA.simulation.universe1Progress().completed`),4);
    assert.match(await evaluate(`document.querySelector('#discovery').textContent`),/UNIVERSE 1 COMPLETE/);await screenshot('universe-1-complete');
    await evaluate(`document.querySelector('#corporate-tokens').click()`);assert.match(await evaluate(`document.querySelector('.universe-one .earth-summary').textContent`),/4 \/ 4/);await screenshot('four-hidden-worlds-complete');
    await evaluate(`window.__universeQA.save()`);
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('cosmic-corporation-save-v1')).state.universe1.completed.length`),4);
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('cosmic-corporation-save-v1')).state.manufacturing.tokens`),0);
    assert.deepEqual(errors,[]);
    const result={layouts,reveals,completed:4,runtimeErrors:errors,screenshots};await writeFile('UNIVERSE1_BROWSER.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{ws.close();await fetch(`${endpoint}/json/close/${page.id}`);}
