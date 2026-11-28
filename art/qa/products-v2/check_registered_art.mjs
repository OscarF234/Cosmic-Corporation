// Isolated Chrome QA: reads all registered PNGs and captures new product panels.
// Requires an isolated Chrome profile listening on port 9223 and Vite on 8080.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const output='art/qa/products-v2';
const assets=JSON.parse(await readFile('art/product-art-v2.json','utf8')).assets;
const page=await fetch('http://localhost:9223/json/new?http://localhost:8080',{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl),pending=new Map(),errors=[];
let sequence=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
try {
    await send('Runtime.enable');await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:'http://localhost:8080'});await pause(2500);
    const loaded=await evaluate(`Promise.all(${JSON.stringify(assets.map(a=>a.id))}.map(id=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve({id,width:i.naturalWidth,height:i.naturalHeight});i.onerror=()=>resolve({id,error:true});i.src='/assets/products-v2/'+id+'.png';})))`);
    assert.equal(loaded.length,assets.length);assert.ok(loaded.every(i=>i.width===512&&i.height===512));
    const panels=[];
    for(const [id,planet,department] of [['celestial-macaron','venus','bakery'],['ground-beef','mars','meat'],['comet-cola','venus','beverage']]){
        const save=await evaluate(`(async()=>{const {CosmicSimulation}=await import('/src/cosmic/simulation.js');const {captureCosmicSave}=await import('/src/cosmic/save.js');const {departmentById}=await import('/src/cosmic/data.js');const s=new CosmicSimulation();s.money=1e30;s.buyPlanet('${planet}');s.buyDepartment('${planet}','${department}');const p=departmentById['${department}'].catalog.find(p=>p.id==='${id}');s.planets['${planet}'].departments['${department}'].value=p.unlockLevel;s.remember('${department}',p.id);return captureCosmicSave(s);})()`);
        const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('cosmic-corporation-save-v1',${JSON.stringify(JSON.stringify(save))})`});
        await send('Page.reload');await pause(1800);await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
        await click(`[data-planet="${planet}"]`);
        await evaluate(`Array.from(document.querySelectorAll('.department-tabs button')).find(b=>b.textContent===${JSON.stringify({bakery:'Golden Crust',meat:'Primal Cuts',beverage:'Cosmic Sips'}[department])}).click()`);
        await pause(450);
        const result=await evaluate(`({name:document.querySelector('.product-copy h3').textContent,src:document.querySelector('.product-hero img').getAttribute('src'),width:document.querySelector('.product-hero img').naturalWidth,overflow:document.documentElement.scrollWidth>innerWidth})`);
        assert.ok(result.src.endsWith('products-v2/'+id+'.png'));assert.equal(result.width,512);assert.equal(result.overflow,false);
        const {data}=await send('Page.captureScreenshot',{format:'png'});await writeFile(`${output}/current-panel-${id}.png`,Buffer.from(data,'base64'));panels.push(result);
    }
    assert.deepEqual(errors,[]);
    const report={loaded:loaded.length,panels,errors};
    await writeFile(`${output}/browser-validation.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
} finally {
    ws.close();await fetch(`http://localhost:9223/json/close/${page.id}`);
}
