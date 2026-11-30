// Real Phaser scene + production UI, isolated QA profile and origin (8087).
// Does not edit gameplay code or the player's save on the normal dev origin.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root='art/qa/products-v2', origin='http://localhost:8087';
const assets=JSON.parse(await readFile('art/product-art-v2.json','utf8')).assets;
const page=await fetch(`http://localhost:9223/json/new?${origin}/${root}/runtime-art-check.html`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl), pending=new Map(), errors=[];
let sequence=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const capture=async name=>{const {data}=await send('Page.captureScreenshot',{format:'png'});await writeFile(`${root}/${name}.png`,Buffer.from(data,'base64'));};
try {
    await send('Runtime.enable');await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    const cleanup=await send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');"});
    await send('Page.navigate',{url:`${origin}/${root}/runtime-art-check.html`});
    for(let i=0;i<40;i++){if(await evaluate('!!window.__artQaGame?.scene?.getScene("Cosmic")?.ui?.scene'))break;await pause(500);}
    const loaded=await evaluate(`Promise.all(${JSON.stringify(assets.map(a=>a.id))}.map(id=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve({id,width:i.naturalWidth,height:i.naturalHeight});i.onerror=()=>resolve({id,error:true});i.src='/assets/products-v2/'+id+'.png';})))`);
    assert.ok(loaded.every(i=>i.width===512&&i.height===512));
    // Test fixture only: reveal nine original worlds and discoveries in memory.
    await evaluate(`(async()=>{const {departmentById,planets}=await import('/src/cosmic/data.js');const scene=window.__artQaGame.scene.getScene('Cosmic'),s=scene.simulation;for(const config of planets.filter(p=>['fruit','meat','bakery','beverage','snack','footwear','clothing','frost','toy'].includes(p.department))){s.planets[config.id].owned=true;for(const type of config.departments){s.planets[config.id].departments[type].owned=true;for(const product of departmentById[type].catalog)s.remember(type,product.id);}s.ensureShips(config.id);}return true;})()`);
    const panels=[];
    for(const [planet,type,id] of [['glacia','frost','frozen-singularity'],['ludara','toy','rubber-duck'],['ludara','toy','robot-toy']]){
        await evaluate(`(async()=>{const {departmentById}=await import('/src/cosmic/data.js');const scene=window.__artQaGame.scene.getScene('Cosmic');scene.simulation.planets['${planet}'].departments['${type}'].value=departmentById['${type}'].catalog.find(p=>p.id==='${id}').unlockLevel;scene.ui.selectPlanet('${planet}');})()`);
        await pause(900);
        const result=await evaluate(`(()=>{const i=document.querySelector('.product-hero img');return {id:'${id}',src:i?.getAttribute('src'),width:i?.naturalWidth,name:document.querySelector('.product-copy h3')?.textContent,overflow:document.documentElement.scrollWidth>innerWidth};})()`);
        assert.ok(result.src?.endsWith(`products-v2/${id}.png`));assert.equal(result.width,512);assert.equal(result.overflow,false);
        await capture(`current-panel-${id}`);panels.push(result);
        await evaluate(`document.querySelector('.discovery-progress button').click()`);await pause(700);
        const collection=await evaluate(`({count:document.querySelectorAll('.collection-item').length,broken:[...document.querySelectorAll('.collection-item img')].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src),newArt:[...document.querySelectorAll('.collection-item img')].filter(i=>i.src.includes('products-v2')).length})`);
        assert.equal(collection.count,50);assert.deepEqual(collection.broken,[]);
        await capture(`current-collection-${type}`);result.collection=collection;
        await evaluate(`document.getElementById('modal-close').click()`);
    }
    assert.equal(await evaluate("document.getElementById('notice').textContent.includes('Autosave failed')"),false);
    assert.deepEqual(errors,[]);
    const report={loaded:loaded.length,panels,errors,origin,playerSaveUntouched:true};
    await writeFile(`${root}/current-browser-validation.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
} finally {ws.close();await fetch(`http://localhost:9223/json/close/${page.id}`);}
