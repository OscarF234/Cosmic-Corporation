// Use the dedicated QA browser and a separate origin, preserving player saves.
import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:8112';
const page = await fetch(`http://127.0.0.1:9223/json/new?${base}`, {method:'PUT'}).then(r=>r.json());
const ws = new WebSocket(page.webSocketDebuggerUrl), pending = new Map(), errors = [];
let sequence = 0;
ws.onmessage = ({data}) => {
    const m = JSON.parse(data);
    if (m.id) { const p=pending.get(m.id); pending.delete(m.id); m.error?p.reject(m.error):p.resolve(m.result); }
    if (m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails);
};
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
const send = (method,params={})=>new Promise((resolve,reject)=>{
    const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
});
const evaluate = async expression=>{
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;
};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const click = async expression=>{
    const {x,y}=await evaluate(`(()=>{const r=(${expression}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
};
try {
    await send('Runtime.enable');await send('Page.enable');await send('Page.bringToFront');
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');localStorage.setItem('cosmic-presentation',JSON.stringify({muted:false,volume:.25}));`});
    await send('Page.navigate',{url:base});
    for(let i=0;i<100;i++){if(await evaluate(`!!document.querySelector('#data-open')`))break;await pause(100);}
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__musicQA=this;return step.apply(this,args);};})()`);
    for(let i=0;i<60;i++){if(await evaluate('!!window.__musicQA'))break;await pause(100);}
    assert.equal(await evaluate('window.__musicQA.ui.music.audio.paused'),true);
    await click(`document.querySelector('#data-open')`);
    for(let i=0;i<100;i++){if(await evaluate('window.__musicQA.ui.music.audio.currentTime>.1'))break;await pause(100);}
    const playback=await evaluate(`(()=>{const a=window.__musicQA.ui.music.audio;return {src:a.currentSrc,loop:a.loop,time:a.currentTime,duration:a.duration,paused:a.paused,error:a.error?.message??null};})()`);
    assert.ok(playback.src.endsWith('/assets/cosmic_corporation_calm_space_loop.ogg'));
    assert.equal(playback.loop,true);assert.equal(playback.paused,false);assert.ok(playback.time>.1);assert.equal(playback.error,null);
    await evaluate('window.__musicQA.ui.music.audio.currentTime=window.__musicQA.ui.music.audio.duration-.15');
    for(let i=0;i<100;i++) {
        await pause(100);
        if(await evaluate('window.__musicQA.ui.music.audio.currentTime<3&&!window.__musicQA.ui.music.audio.paused'))break;
    }
    const loopedTime=await evaluate('window.__musicQA.ui.music.audio.currentTime');
    assert.ok(loopedTime>0&&loopedTime<3,`Expected track to wrap, got ${loopedTime}`);
    await click(`[...document.querySelectorAll('#modal-body button')].find(b=>b.textContent==='Mute')`);
    assert.equal(await evaluate('window.__musicQA.ui.music.audio.paused'),true);
    const mutedTime=await evaluate('window.__musicQA.ui.music.audio.currentTime');
    await click(`[...document.querySelectorAll('#modal-body button')].find(b=>b.textContent==='Unmute')`);
    await pause(250);
    assert.ok(await evaluate(`window.__musicQA.ui.music.audio.currentTime>${mutedTime}`));
    await evaluate(`const input=document.querySelector('#modal-body input[type=range]');input.value='.1';input.dispatchEvent(new Event('input',{bubbles:true}));`);
    assert.equal(await evaluate('window.__musicQA.ui.music.audio.volume'),.1);
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('cosmic-presentation')).volume`),.1);
    await evaluate('window.__musicQA.ui.music.destroy()');
    assert.equal(await evaluate('window.__musicQA.ui.music.audio'),null);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({playback,loopedTime,muteResume:true,volume:.1,cleanup:true,errors},null,2));
} finally {
    ws.close();await fetch(`http://127.0.0.1:9223/json/close/${page.id}`);
}
