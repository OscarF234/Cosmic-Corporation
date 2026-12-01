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
const fixture=new CosmicSimulation();fixture.planets.venus.departments.fruit.value=500;
for(const p of departmentById.fruit.catalog)if(p.unlockLevel<=500)fixture.remember('fruit',p.id);fixture.factory.ensureUnlocked(false);
const saved=captureCosmicSave(fixture),output=await mkdtemp(join(tmpdir(),'cosmic-manufacturing-')),screenshots=[],layouts=[];
const screenshot=async name=>{const path=join(output,`${name}.png`),r=await send('Page.captureScreenshot',{format:'png'});await writeFile(path,Buffer.from(r.data,'base64'));screenshots.push(path);};
const click=async text=>evaluate(`(()=>{const b=[...document.querySelectorAll('#modal-body button')].find(b=>b.textContent===${JSON.stringify(text)}&&!b.disabled);if(!b)throw Error('Missing enabled button: '+${JSON.stringify(text)});b.click();})()`);
try{
    await send('Runtime.enable');await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const save=${JSON.stringify(saved)};save.savedAt=Date.now();localStorage.setItem('cosmic-corporation-save-v1',JSON.stringify(save));localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true,intensity:'reduced',volume:0}));})()`});
    await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:base});
    await wait(`!!document.querySelector('[data-upgrade="value"] button')`);
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__manufacturingQA=this;return step.apply(this,args);};})()`);
    await wait('!!window.__manufacturingQA');await evaluate(`window.__manufacturingQA.step=()=>{};window.__manufacturingQA.ui.selectPlanet(null)`);
    assert.equal(await evaluate(`document.querySelectorAll('#planet-panel button').length`),1);
    assert.equal(await evaluate(`document.querySelector('#planet-panel button').textContent`),'Custom Orders');
    for(const [width,height] of [[1920,1080],[1280,800],[900,700]]){
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await pause(160);
        const hud=await evaluate(`(()=>{const research=document.querySelector('#research-open').getBoundingClientRect(),manufacturing=document.querySelector('#manufacturing-open').getBoundingClientRect();return {below:manufacturing.top>=research.bottom,sameColumn:Math.abs(research.left-manufacturing.left)<1,inside:manufacturing.right<=innerWidth};})()`);
        assert.equal(hud.below,true);assert.equal(hud.sameColumn,true);assert.equal(hud.inside,true);
        for(const view of ['orders','manufacturing','production']){
            await evaluate(`if(!document.querySelector('#modal').hidden)document.querySelector('#modal-close').click()`);
            if(view==='orders')await evaluate(`window.__manufacturingQA.ui.selectPlanet(null);document.querySelector('#planet-panel button').click()`);
            if(view==='manufacturing')await evaluate(`document.querySelector('#manufacturing-open').click()`);
            if(view==='production')await evaluate(`window.__manufacturingQA.ui.selectPlanet('venus');document.querySelector('.production-product-button').click()`);
            await pause(100);
            const layout=await evaluate(`(()=>{const body=document.querySelector('#modal-body'),root=document.querySelector('.earth-market').getBoundingClientRect();return {width:innerWidth,height:innerHeight,view:${JSON.stringify(view)},horizontalOverflow:body.scrollWidth>body.clientWidth+1,inside:root.left>=0&&root.right<=innerWidth,recipeCards:document.querySelectorAll('.earth-recipe').length,orderCards:document.querySelectorAll('.earth-order').length,productChoices:document.querySelectorAll('.production-option').length};})()`);
            assert.equal(layout.horizontalOverflow,false);assert.equal(layout.inside,true);assert.ok(layout.recipeCards<=8);
            if(view==='orders'){assert.equal(layout.recipeCards,0);assert.equal(layout.orderCards,1);}
            if(view==='manufacturing'){
                assert.equal(layout.orderCards,0);
                assert.equal(await evaluate(`document.querySelectorAll('.earth-recipe-art.manufacturing-art-placeholder').length`),layout.recipeCards);
                assert.match(await evaluate(`document.querySelector('.earth-ingredient img').getAttribute('src')`),/products-v2\/apple\.png$/);
                await wait(`[...document.querySelectorAll('.earth-ingredient img')].every(i=>i.complete&&i.naturalWidth>0)`);
                assert.equal(await evaluate(`document.querySelector('.earth-ingredient-quantity').textContent`),'0 / 2');
                await evaluate(`(()=>{const input=document.querySelector('.earth-recipe-actions input');input.value=3;input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
                assert.equal(await evaluate(`document.querySelector('.earth-ingredient-quantity').textContent`),'0 / 6');
            }
            if(view==='production'){
                assert.equal(layout.productChoices,12);
                assert.match(await evaluate(`document.querySelector('[data-production-product="product:fruit:apple"] img').getAttribute('src')`),/products-v2\/apple\.png$/);
                await wait(`[...document.querySelectorAll('.production-option img:not([hidden])')].every(i=>i.complete&&i.naturalWidth>0)`);
                assert.equal(await evaluate(`document.querySelector('.production-product-button').textContent`),'');
                if(width===1920)assert.ok(await evaluate(`document.querySelector('.production-product-button img').getBoundingClientRect().width>180`));
            }
            layouts.push(layout);await screenshot(`${view}-${width}x${height}`);
            if(view==='production'){
                await evaluate(`document.querySelector('#modal-close').click()`);
                if(width>=1280)assert.equal(await evaluate(`[...document.querySelectorAll('.upgrade-unit')].every(card=>card.getBoundingClientRect().right<=innerWidth)`),true);
                await screenshot(`planet-art-${width}x${height}`);
            }
        }
    }
    await evaluate(`document.querySelector('#modal-close').click();window.__manufacturingQA.ui.selectPlanet(null);document.querySelector('#planet-panel button').click()`);
    await click('Make items');
    assert.equal(await evaluate(`document.querySelector('#modal-title').textContent`),'Manufacturing');
    assert.equal(await evaluate(`document.querySelectorAll('.earth-recipe').length`),1);
    assert.equal(await evaluate(`Number(document.querySelector('.earth-recipe-actions input').value)`),3);
    await click('Plan ingredients');await click('Queue batch');
    assert.equal(await evaluate(`window.__manufacturingQA.simulation.factory.currentProduct('venus').name`),'Apple');
    await evaluate(`window.__manufacturingQA.simulation.advance(100,{emitEvents:false});window.__manufacturingQA.ui.update()`);
    assert.equal(await evaluate(`window.__manufacturingQA.simulation.manufacturing.queue[0].status`),'waiting');
    await evaluate(`document.querySelector('#modal-close').click();window.__manufacturingQA.ui.selectPlanet('venus');document.querySelector('.production-product-button').click();document.querySelector('[data-production-product="product:fruit:banana"]').click()`);
    assert.equal(await evaluate(`window.__manufacturingQA.simulation.factory.currentProduct('venus').name`),'Banana');
    assert.equal(await evaluate(`Object.keys(window.__manufacturingQA.simulation.factory.allocation('venus')).length`),1);
    await click('Done');assert.equal(await evaluate(`document.querySelector('.product-copy h3').textContent`),'Banana');
    await evaluate(`window.__manufacturingQA.simulation.advance(100,{emitEvents:false});window.__manufacturingQA.ui.update();window.__manufacturingQA.ui.selectPlanet(null);document.querySelector('#planet-panel button').click()`);
    assert.equal(await evaluate(`window.__manufacturingQA.simulation.manufacturing.inventory['crafted:orchard-salad'].quantity`),3);
    const quote=await evaluate(`window.__manufacturingQA.simulation.manufacturing.orders[0].cash`),before=await evaluate('window.__manufacturingQA.simulation.money');
    await click('Fulfill order');const after=await evaluate(`({money:window.__manufacturingQA.simulation.money,tokens:window.__manufacturingQA.simulation.manufacturing.tokens,fulfilled:window.__manufacturingQA.simulation.manufacturing.fulfilled})`);
    assert.ok(Math.abs(after.money-before-quote)<quote*1e-10);assert.equal(after.tokens,8);assert.equal(after.fulfilled,1);await screenshot('custom-order-fulfilled');
    await evaluate(`window.__manufacturingQA.save()`);
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('cosmic-corporation-save-v1')).state.manufacturing.fulfilled`),1);
    await evaluate(`document.querySelector('#modal-close').click();window.__manufacturingQA.ui.selectPlanet('venus');document.querySelector('.production-product-button').click()`);
    const funds=await evaluate(`window.__manufacturingQA.simulation.money`);await click('Follow newest discoveries');
    assert.equal(await evaluate(`window.__manufacturingQA.simulation.factory.currentProduct('venus').name`),'Grape');
    assert.equal(await evaluate(`window.__manufacturingQA.simulation.money`),funds);await click('Done');
    assert.equal(await evaluate(`document.querySelectorAll('.upgrade-unit').length`),2);await screenshot('planet-dock-preserved');
    // Advanced catalog: pagination and nested ingredient sources remain usable.
    const advanced=new CosmicSimulation();advanced.researched=research.filter(t=>!t.galaxy).map(t=>t.id);
    for(const p of planets){ownWorld(advanced,p.id);advanced.planets[p.id].departments[p.department].value=10000;for(const r of departmentById[p.department].catalog)advanced.remember(p.department,r.id);}
    advanced.factory.ensureUnlocked(false);
    await evaluate(`window.__manufacturingQA.simulation.restore(${JSON.stringify(advanced.capture())});document.querySelector('#manufacturing-open').click()`);
    assert.equal(await evaluate(`document.querySelectorAll('.earth-recipe').length`),8);await click('Next');assert.equal(await evaluate(`document.querySelectorAll('.earth-recipe').length`),8);
    await evaluate(`document.querySelector('.earth-recipes').scrollIntoView({block:'start'})`);await pause(100);await screenshot('advanced-recipes');
    await evaluate(`document.querySelector('.earth-automation').scrollIntoView({block:'start'})`);await pause(100);await screenshot('corporate-managers');assert.deepEqual(errors,[]);
    const result={layouts,firstOrder:after,screenshots,errors,workflow:'single-product-planets-custom-orders'};await writeFile('MANUFACTURING_BROWSER.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{ws.close();await fetch(`${endpoint}/json/close/${page.id}`);}
