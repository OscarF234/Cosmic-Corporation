// Dedicated QA browser + isolated origin; sample native rendered camera motion.
import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:8111';
const page = await fetch(`http://127.0.0.1:9223/json/new?${base}`, { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(page.webSocketDebuggerUrl), pending = new Map(), errors = [];
let sequence = 0;
ws.onmessage = ({data}) => {
    const m = JSON.parse(data);
    if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(m.error) : p.resolve(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails);
};
await new Promise(resolve => ws.addEventListener('open', resolve, {once:true}));
const send = (method,params={}) => new Promise((resolve,reject) => {
    const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
});
const evaluate = async expression => {
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;
};
const pause = ms => new Promise(r=>setTimeout(r,ms));
const measure = trigger => evaluate(`(async()=>{
    const s=window.__shakeQA,c=s.cameras.main;
    c.shakeEffect.reset();s.fit();
    const target={...s.target},samples=[];
    ${trigger};
    const kind=c.shakeEffect.unlockKind,duration=c.shakeEffect.duration;
    for(let i=0;i<42;i++) {
        await new Promise(requestAnimationFrame);
        const density=s.scale.width/s.game.canvas.getBoundingClientRect().width;
        const p=c.matrixCombined.transformPoint(550,390);
        samples.push({x:p.x/density,y:p.y/density,offset:Math.max(Math.abs(c.shakeEffect._offsetX),Math.abs(c.shakeEffect._offsetY))*c.zoom/density});
    }
    return {kind,duration,peak:Math.max(...samples.map(p=>p.offset)),
        renderedRange:Math.max(Math.max(...samples.map(p=>p.x))-Math.min(...samples.map(p=>p.x)),Math.max(...samples.map(p=>p.y))-Math.min(...samples.map(p=>p.y))),
        settled:!c.shakeEffect.isRunning,targetUnchanged:target.x===s.target.x&&target.y===s.target.y};
})()`);
try {
    await send('Runtime.enable');await send('Page.enable');await send('Page.bringToFront');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');localStorage.setItem('cosmic-presentation',JSON.stringify({intensity:'normal',shake:false,muted:true}));`});
    await send('Page.navigate',{url:base});
    for(let i=0;i<100;i++){if(await evaluate(`!!document.querySelector('[data-upgrade="value"] button')`))break;await pause(100);}
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__shakeQA=this;return step.apply(this,args);};})()`);
    for(let i=0;i<60;i++){if(await evaluate('!!window.__shakeQA'))break;await pause(100);}
    assert.equal(await evaluate('!!window.__shakeQA'),true);
    await evaluate(`document.querySelector('#data-open').click();[...document.querySelectorAll('#modal-body button')].find(b=>b.textContent==='Enable effects').click()`);
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('cosmic-presentation')).shake`),true);
    const preview=await measure(`document.querySelector('#modal-body button')&&[...document.querySelectorAll('#modal-body button')].find(b=>b.textContent==='Test camera shake').click()`);
    assert.equal(preview.kind,'planet');assert.ok(preview.peak>3&&preview.peak<=12.01&&preview.renderedRange>4&&preview.settled&&preview.targetUnchanged);
    await evaluate(`document.querySelector('#modal-close').click();const s=window.__shakeQA;s.simulation.money=1e9;s.simulation.planets.venus.departments.fruit.value=9;s.ui.selectPlanet('venus');s.ui.update()`);
    const product=await measure(`document.querySelector('[data-upgrade="value"] button').click()`);
    assert.equal(product.kind,'product');assert.ok(product.peak>1&&product.renderedRange>1&&product.settled);
    await evaluate(`[...document.querySelectorAll('.bulk-controls button')].find(b=>b.textContent.endsWith('10')).click()`);
    const upgrade=await measure(`document.querySelector('[data-upgrade="value"] button').click()`);
    assert.equal(upgrade.kind,'upgrade');assert.ok(upgrade.peak>.5&&upgrade.renderedRange>1&&upgrade.settled);
    await evaluate(`window.__shakeQA.ui.settings.shake=false`);
    assert.equal(await evaluate(`window.__shakeQA.previewShake()`),false);
    assert.equal(await evaluate(`window.__shakeQA.cameras.main.shakeEffect.isRunning`),false);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({preview,product,upgrade,errors},null,2));
} finally {
    ws.close();await fetch(`http://127.0.0.1:9223/json/close/${page.id}`);
}
