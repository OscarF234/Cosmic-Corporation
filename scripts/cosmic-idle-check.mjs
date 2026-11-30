// Browser save/return regression, isolated from the player's browser profile.
// Run against the QA Vite server on 8114 and dedicated headless Chrome on 9223.
import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const page=await fetch('http://127.0.0.1:9223/json/new?http://127.0.0.1:8114',{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl),pending=new Map(),errors=[];let id=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const sequence=++id;pending.set(sequence,{resolve,reject});ws.send(JSON.stringify({id:sequence,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const until=async expression=>{for(let n=0;n<100;n++){if(await evaluate(expression))return;await pause(100);}throw Error(`Timed out: ${expression}`);};
const output=await mkdtemp(join(tmpdir(),'cosmic-idle-'));
try {
    await send('Runtime.enable');await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
    // A fixed QA clock makes repeated reloads prove exact single crediting.
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`Date.now=()=>1800000000000;
        if(!sessionStorage.getItem('idle-qa')){localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');sessionStorage.setItem('idle-qa','1');}
        localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true,intensity:'reduced'}));`});
    await send('Page.navigate',{url:'http://127.0.0.1:8114'});await until(`!!document.querySelector('.product-hero img')`);
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;
        const {CosmicScene}=await import(url),step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__idleQA=this;return step.apply(this,args);};})()`);
    await until('!!window.__idleQA');
    const expected=await evaluate(`(async()=>{const scene=window.__idleQA;clearInterval(scene.autosave);clearInterval(scene.backgroundTimer);
        document.removeEventListener('visibilitychange',scene.visibility);window.removeEventListener('pagehide',scene.pagehide);scene.step=()=>{};
        const {CosmicSimulation}=await import('/src/cosmic/simulation.js');const {captureCosmicSave,SAVE_KEY}=await import('/src/cosmic/save.js');
        const {economyMoney}=await import('/src/cosmic/economyFormat.js');
        const s=new CosmicSimulation();s.money=1e9;s.buyUpgrade('venus','fruit','level',100);s.buyPackaging('venus');
        s.grantBoosts('qa-earned',{freight:1,rush:1});for(const type of ['market','overdrive','freight','rush'])s.activateBoost(type,'venus');s.advance(10);
        const file=captureCosmicSave(s,Date.now()-600000),before=s.money;s.advance(600);
        const result={money:s.money,earned:s.money-before,formatted:economyMoney(s.money-before),boosts:s.boosts};
        localStorage.setItem(SAVE_KEY,JSON.stringify(file));return result;})()`);
    await send('Page.reload');await until(`!!document.querySelector('#offline-earnings')`);
    const first=await evaluate(`(()=>{const file=JSON.parse(localStorage.getItem('cosmic-corporation-save-v1'));
        return {earned:document.querySelector('#offline-earned').textContent,text:document.querySelector('#offline-earnings-body').textContent,
            savedMoney:file.state.money,savedAt:file.savedAt,boosts:file.state.boosts};})()`);
    assert.equal(first.savedMoney,expected.money);assert.equal(first.earned,expected.formatted);
    assert.equal(first.savedAt,1800000000000);assert.deepEqual(first.boosts,expected.boosts);
    assert.match(first.text,/10m/);assert.match(first.text,/Delivery Rush/);assert.match(first.text,/units delivered/);
    const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(output,'offline-return-1280.png'),Buffer.from(shot.data,'base64'));
    await evaluate(`document.querySelector('#offline-earnings button').click();true`);
    await send('Page.reload');await until(`!!document.querySelector('.product-hero img')`);
    const second=await evaluate(`({summary:!!document.querySelector('#offline-earnings'),money:JSON.parse(localStorage.getItem('cosmic-corporation-save-v1')).state.money})`);
    assert.equal(second.summary,false);assert.equal(second.money,expected.money);assert.deepEqual(errors,[]);
    console.log(JSON.stringify({output,first,second,errors},null,2));
} finally {ws.close();await fetch(`http://127.0.0.1:9223/json/close/${page.id}`);}
