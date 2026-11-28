// Read-only gameplay QA in a dedicated Chrome profile on port 9223.
// Never connect this runner to the player's browser/profile.
import {mkdir, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {formatMoney} from '../src/game/ui/formatNumber.js';
import {formatDelivery} from '../src/cosmic/deliveryFeedback.js';
const output='art/qa/space-feel';
const base=process.env.COSMIC_QA_BASE??'http://localhost:8080';
await mkdir(output,{recursive:true});
const page=await fetch(`http://localhost:9223/json/new?${base}`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl), pending=new Map(), errors=[];
let sequence=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const near=(a,b)=>assert.ok(Math.abs(a-b)<=Math.max(1e-7,Math.abs(b)*1e-10),`${a} != ${b}`);
const screenshot=async name=>{const {data}=await send('Page.captureScreenshot',{format:'png'});await writeFile(`${output}/${name}.png`,Buffer.from(data,'base64'));};
const hook=async()=>{
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__cosmicQA=this;return step.apply(this,args);};})()`);
    for(let i=0;i<30;i++){if(await evaluate('!!window.__cosmicQA'))return;await pause(100);}
    throw Error('Scene did not start');
};
const clickPlanet=async id=>{
    const point=await evaluate(`(()=>{const s=window.__cosmicQA,n=s.nodes.get('${id}'),c=s.cameras.main,r=s.game.canvas.getBoundingClientRect();return{x:r.x+(n.image.x-c.scrollX)*c.zoom*r.width/s.scale.width,y:r.y+(n.image.y-c.scrollY)*c.zoom*r.height/s.scale.height};})()`);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});await pause(100);
};
const bounds=()=>evaluate(`(()=>{const s=window.__cosmicQA,c=s.cameras.main;return [...s.nodes.values()].filter(n=>n.image.visible).map(n=>({id:n.config.id,x:n.image.x,y:n.image.y,inside:n.image.getBounds().left>=c.worldView.left&&n.image.getBounds().right<=c.worldView.right&&n.image.getBounds().top>=c.worldView.top&&n.text.getBounds().top>=c.worldView.top&&n.text.getBounds().bottom<=c.worldView.bottom&&(!n.status.visible||n.status.getBounds().bottom<=c.worldView.bottom)}));})()`);
const result={};
try {
    await send('Runtime.enable');await send('Page.enable');
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');localStorage.setItem('cosmic-presentation',JSON.stringify({intensity:'normal',muted:true,volume:0}));`});
    await send('Page.navigate',{url:base});await pause(3000);await hook();
    await evaluate(`(()=>{const s=window.__cosmicQA,original=s.feel.pulseDelivery.bind(s.feel);s.__pulseObserved=false;s.feel.pulseDelivery=(...args)=>{original(...args);s.__pulseObserved||=!!s.feel.deliveryPulse;};})()`);
    const initial=await bounds();await screenshot('orbits-desktop');
    const before=await evaluate('window.__cosmicQA.simulation.money');
    await evaluate('window.__cosmicQA.__originalStep=window.__cosmicQA.step;window.__cosmicQA.step=()=>{}');
    await evaluate('window.__cosmicQA.motionSeconds+=120');await pause(100);
    const moved=await bounds();
    assert.deepEqual(moved.find(n=>n.id==='earth'),initial.find(n=>n.id==='earth'));
    for(const n of moved.filter(n=>n.id!=='earth'))assert.ok(Math.hypot(n.x-initial.find(p=>p.id===n.id).x,n.y-initial.find(p=>p.id===n.id).y)>40);
    assert.equal(await evaluate('window.__cosmicQA.simulation.money'),before,'Visual motion must not manufacture cash');
    await evaluate('window.__cosmicQA.step=window.__cosmicQA.__originalStep');
    await clickPlanet('mars');assert.equal(await evaluate('window.__cosmicQA.ui.selectedPlanet'),'mars');
    await clickPlanet('earth');assert.equal(await evaluate('window.__cosmicQA.ui.selectedPlanet'),null);
    await clickPlanet('venus');assert.equal(await evaluate('window.__cosmicQA.ui.selectedPlanet'),'venus');
    result.orbits={initial,moved};
    if(process.argv.includes('--effects')) {
        for(let i=0;i<60;i++) {if(await evaluate('window.__cosmicQA.ships.size>0'))break;await pause(100);}
        await pause(2100);
        result.trails=await evaluate(`(()=>{const s=window.__cosmicQA;return{ships:s.ships.size,history:[...s.ships.values()].map(v=>v.trail.count),particles:s.feel.particles.length,objects:s.children.list.length};})()`);
        assert.ok(result.trails.ships>0);assert.ok(result.trails.history.every(n=>n>0&&n<=24));
        await screenshot('cargo-trails');
        await evaluate(`window.__cosmicQA.ui.settings.intensity='reduced'`);await pause(150);
        assert.ok(await evaluate('[...window.__cosmicQA.ships.values()].every(s=>s.trail.count===0)'));
        await screenshot('reduced-effects');
        await evaluate(`window.__cosmicQA.ui.settings.intensity='normal'`);
    }
    if(process.argv.includes('--cash')) {
        // Freeze the next REAL reveal at 240 ms for a reliable screenshot,
        // rather than racing a 1.55-second popup through CDP under CPU load.
        await evaluate(`(()=>{const s=window.__cosmicQA,d=s.deliveries,show=d.show.bind(d);window.__deliveryFrozen=false;let captured=false;d.show=(...args)=>{show(...args);if(captured)return;captured=true;setTimeout(()=>{s.__frozenStep=s.step;s.step=()=>{};s.game.loop.sleep();window.__deliveryFrozen=true;},240);};})()`);
        for(let i=0;i<200;i++) {
            if(await evaluate('window.__deliveryFrozen'))break;
            await pause(30);
        }
        assert.equal(await evaluate('window.__deliveryFrozen'),true);
        result.counterStart=await evaluate(`({actual:window.__cosmicQA.simulation.money,displayed:document.querySelector('#cash').textContent})`);
        for(let i=0;i<30;i++) {
            if(await evaluate('!!window.__cosmicQA.deliveries.lastShown'))break;await pause(30);
        }
        await pause(150);
        result.delivery=await evaluate(`(()=>{const s=window.__cosmicQA,d=s.deliveries;return{actual:s.simulation.money,earned:s.simulation.stats.earned,received:d.receipts.receivedValue,shown:d.receipts.shownValue,last:d.lastShown,popups:d.labels.filter(l=>l.active).map(l=>({amount:l.amount.text,scale:l.motion.pop})),displayed:document.querySelector('#cash').textContent,pulseObserved:s.__pulseObserved};})()`);
        near(result.delivery.actual,25+result.delivery.earned);
        near(result.delivery.received,result.delivery.earned);
        near(result.delivery.shown,result.delivery.earned);
        assert.ok(result.delivery.last.value>0);assert.equal(result.delivery.popups[0].amount,`+${formatDelivery(result.delivery.last.value)}`);
        assert.equal(result.delivery.displayed,formatMoney(result.delivery.actual));assert.equal(result.delivery.pulseObserved,true);
        await screenshot('real-delivery');
        await evaluate(`(()=>{const s=window.__cosmicQA;s.step=s.__frozenStep;s.lastClock=Date.now();s.game.loop.wake();})()`);
    }
    for(const [width,height,name] of [[390,844,'phone'],[1024,768,'tablet']]){
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<700});await pause(700);
        result[name]=await bounds();assert.ok(result[name].every(n=>n.inside),`${name} framing`);await screenshot(`orbits-${name}`);
    }
    if(process.argv.includes('--cash')) {
        await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await pause(500);
        // Explicit test-only ownership fixture: do not couple visual QA to
        // changing campaign unlock gates or alter their production formulas.
        const baseline=await evaluate(`(()=>{const s=window.__cosmicQA.simulation;s.money=1e9;for(const id of ['venus','mars','europa']){const p=s.planets[id];p.owned=true;const department=Object.keys(p.departments)[0];p.departments[department].owned=true;s.buyUpgrade(id,department,'value',10);s.buyUpgrade(id,department,'speed',10);s.buyUpgrade(id,department,'transport',10);}s.drainEvents();window.__cosmicQA.ui.update();return{earned:s.stats.earned,received:window.__cosmicQA.deliveries.receipts.receivedValue};})()`);
        await pause(4500);
        for(let i=0;i<40;i++) {
            if(await evaluate(`(window.__cosmicQA.deliveries.lastShown?.value??0)>${result.delivery.last.value}`))break;
            await pause(50);
        }
        await pause(180);
        result.busy=await evaluate(`(()=>{const s=window.__cosmicQA;return{earned:s.simulation.stats.earned,received:s.deliveries.receipts.receivedValue,pending:s.deliveries.receipts.pendingValue,shown:s.deliveries.receipts.shownValue,last:s.deliveries.lastShown,objects:s.children.list.length,ships:s.ships.size,pooledShips:s.shipPool.length,particles:s.feel.particles.length,labels:s.deliveries.labels.length};})()`);
        assert.ok(Math.abs((result.busy.earned-baseline.earned)-(result.busy.received-baseline.received))<1e-6);
        assert.ok(Math.abs(result.busy.shown+result.busy.pending-result.busy.received)<1e-6);
        assert.ok(result.busy.ships<=24);assert.ok(result.busy.particles<=48);assert.equal(result.busy.labels,2);
        await screenshot('busy-system');
        result.frames=[];
        for(let i=0;i<12;i++) {
            await pause(300);
            result.frames.push(await evaluate(`(()=>{const s=window.__cosmicQA,labels=s.deliveries.labels.filter(l=>l.active),rects=labels.map(l=>l.container.getBounds());return{objects:s.children.list.length,ships:s.ships.size,pool:s.shipPool.length,particles:s.feel.particles.length,labels:labels.length,overlap:rects.length===2&&rects[0].left<rects[1].right&&rects[0].right>rects[1].left&&rects[0].top<rects[1].bottom&&rects[0].bottom>rects[1].top};})()`));
        }
        assert.ok(result.frames.every(f=>f.objects<80&&f.ships<=24&&f.particles<=48&&f.labels<=2&&!f.overlap));
        await evaluate(`window.__cosmicQA.ui.settings.intensity='reduced'`);await pause(1600);
        result.reduced=await evaluate(`(()=>{const s=window.__cosmicQA;return{particles:s.feel.particles.length,pulse:s.feel.deliveryPulse,trails:[...s.ships.values()].map(v=>v.trail.count),received:s.deliveries.receipts.receivedValue,shown:s.deliveries.receipts.shownValue,pending:s.deliveries.receipts.pendingValue};})()`);
        assert.equal(result.reduced.particles,0);assert.equal(result.reduced.pulse,null);assert.ok(result.reduced.trails.every(n=>n===0));
        assert.ok(Math.abs(result.reduced.received-result.reduced.shown-result.reduced.pending)<1e-6);
        await screenshot('reduced-delivery');
    }
    // Sample full orbital revolutions, not just the opening composition.
    result.fullOrbitFraming=[];
    await evaluate('window.__cosmicQA.__originalStep=window.__cosmicQA.step;window.__cosmicQA.step=()=>{}');
    for(const [width,height] of [[1440,900],[390,844],[1024,768]]) {
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<700});await pause(300);
        for(let seconds=0;seconds<=1560;seconds+=120) {
            await evaluate(`window.__cosmicQA.motionSeconds=${seconds}`);await pause(40);
            const nodes=await bounds();assert.ok(nodes.every(n=>n.inside),`Full orbit framing at ${width}px / ${seconds}s`);
        }
        result.fullOrbitFraming.push({width,height,samples:14,passed:true});
    }
    await evaluate('window.__cosmicQA.step=window.__cosmicQA.__originalStep');
    if(process.argv.includes('--cash')) {
        await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await pause(300);
        result.interstellar=await evaluate(`(()=>{const s=window.__cosmicQA;for(const id of ['production','materials','capacity','drives','charter','catalog','infrastructure','curvature'])if(!s.simulation.researched.includes(id))s.simulation.researched.push(id);s.simulation.drainEvents();s.ui.selectPlanet('aurora');s.fit();return{satisfied:s.simulation.researched.includes('curvature')};})()`);
        assert.equal(result.interstellar.satisfied,true);await pause(250);
        result.interstellar.nodes=await bounds();assert.deepEqual(result.interstellar.nodes.map(n=>n.id),['earth','aurora','cinder','elysium']);
        assert.ok(result.interstellar.nodes.every(n=>n.inside));await clickPlanet('aurora');
        assert.equal(await evaluate('window.__cosmicQA.ui.selectedPlanet'),'aurora');await screenshot('interstellar-orbits');
    }
    assert.ok(initial.every(n=>n.inside));assert.ok(moved.every(n=>n.inside));assert.deepEqual(errors,[]);
    result.errors=errors;await writeFile(`${output}/space-feel-results.json`,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
} catch(error) {
    console.log(JSON.stringify({errors,state:await evaluate(`({title:document.title,canvas:!!document.querySelector('canvas'),cash:document.querySelector('#cash')?.textContent,resources:performance.getEntriesByType('resource').filter(r=>r.name.includes('SpaceScene')).map(r=>r.name)})`)}));
    await screenshot('failure');throw error;
} finally {ws.close();await fetch(`http://localhost:9223/json/close/${page.id}`);}
