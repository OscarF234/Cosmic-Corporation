// Read-only gameplay QA in a dedicated Chrome profile on port 9223.
// Never connect this runner to the player's browser/profile.
import {mkdir, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {formatMoney} from '../src/game/ui/formatNumber.js';
import {formatDelivery} from '../src/cosmic/deliveryFeedback.js';
import {FEEL} from '../src/cosmic/feelTuning.js';
const output='art/qa/juice';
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
    const point=await evaluate(`(()=>{const s=window.__cosmicQA,n=s.nodes.get('${id}'),c=s.cameras.main,r=s.game.canvas.getBoundingClientRect();return{x:r.x+(n.image.x-c.worldView.left)*c.zoom*r.width/s.scale.width,y:r.y+(n.image.y-c.worldView.top)*c.zoom*r.height/s.scale.height};})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await pause(40);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
    await pause(40);
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});await pause(100);
};
const bounds=()=>evaluate(`(()=>{const s=window.__cosmicQA,c=s.cameras.main;return [...s.nodes.values()].filter(n=>n.image.visible).map(n=>({id:n.config.id,x:n.image.x,y:n.image.y,inside:n.image.getBounds().left>=c.worldView.left&&n.image.getBounds().right<=c.worldView.right&&n.image.getBounds().top>=c.worldView.top&&n.text.getBounds().top>=c.worldView.top&&n.text.getBounds().bottom<=c.worldView.bottom&&(!n.status.visible||n.status.getBounds().bottom<=c.worldView.bottom)}));})()`);
const result={};
try {
    await send('Runtime.enable');await send('Page.enable');
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');localStorage.setItem('cosmic-presentation',JSON.stringify({intensity:'normal',particles:'normal',shake:true,muted:true,volume:0}));`});
    await send('Page.navigate',{url:base});await pause(2500);await hook();
    await evaluate(`(()=>{const s=window.__cosmicQA;s.__shakes=[];s.__shakePixels=[];s.cameras.main.on('camerashakestart',(_,effect,duration)=>s.__shakes.push(duration));s.game.events.on('postrender',()=>{const c=s.cameras.main,e=c.shakeEffect;if(e.isRunning){const density=s.scale.width/s.game.canvas.getBoundingClientRect().width;s.__shakePixels.push(Math.hypot(e._offsetX,e._offsetY)*c.zoom/density);}});s.simulation.money=1e9;s.ui.update();})()`);
    await pause(300);
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/uiFeel.js')).name;const {UIFeel}=await import(url);const burst=UIFeel.prototype.burst;window.__goalSparks=0;UIFeel.prototype.burst=function(node,...args){if(node?.id==='goal-track')window.__goalSparks++;return burst.call(this,node,...args);};})()`);
    result.cleaned=await evaluate(`(()=>{const right=document.querySelector('.hud-actions').getBoundingClientRect(),map=document.querySelector('.space-stage').getBoundingClientRect(),goal=document.querySelector('#next-goal').getBoundingClientRect(),money=document.querySelector('.hud-readouts').getBoundingClientRect();return{removed:['planet-shortcuts','zoom-in','zoom-out','map-home'].every(id=>!document.getElementById(id)),noExports:!document.querySelector('.map-help'),sidebarTop:document.querySelector('.planet-title').getBoundingClientRect().top,between:goal.left>money.right&&goal.right<right.left,buttonsInMap:right.right<=map.right};})()`);
    assert.equal(result.cleaned.removed,true);assert.equal(result.cleaned.noExports,true);assert.ok(result.cleaned.sidebarTop>600);assert.equal(result.cleaned.between,true);assert.equal(result.cleaned.buttonsInMap,true);
    result.layout=await evaluate(`({heading:document.querySelector('.planet-title').textContent,stats:document.querySelector('.planet-summary').children.length,details:!!document.querySelector('.production-details'),visibleMapStatuses:[...window.__cosmicQA.nodes.values()].filter(n=>n.status.visible).length})`);
    assert.equal(result.layout.heading,'Venus');assert.equal(result.layout.stats,4);assert.equal(result.layout.details,false);assert.equal(result.layout.visibleMapStatuses,0);
    result.hud=await evaluate(`({oldBar:!!document.querySelector('.command-bar'),readouts:document.querySelector('.hud-readouts').children.length,actions:[...document.querySelector('.hud-actions').children].map(b=>b.textContent),solLabel:!!document.querySelector('#system-title'),special:!!document.querySelector('[data-upgrade="breakthrough"]'),discovery:document.querySelector('.discovery-progress span').textContent})`);
    assert.ok(await evaluate(`(()=>{const map=document.querySelector('.space-stage').getBoundingClientRect(),dock=document.querySelector('.planet-panel').getBoundingClientRect();return map.width===innerWidth&&map.height>innerHeight*.65&&dock.height<=240&&Math.abs(dock.top-map.bottom)<2;})()`),'Map must span the screen above a compact bottom dock');
    assert.equal(await evaluate(`!!document.querySelector('#system-switch')`),false);
    assert.equal(result.hud.oldBar,false);assert.equal(result.hud.readouts,2);assert.deepEqual(result.hud.actions,['Settings','Research']);assert.equal(result.hud.solLabel,false);assert.equal(result.hud.special,false);assert.match(result.hud.discovery,/\u00d7/);
    result.production=[];
    for(let i=0;i<12;i++) {await pause(100);result.production.push(await evaluate(`({progress:document.querySelector('.production-track').getAttribute('aria-valuenow'),produced:window.__cosmicQA.simulation.productionUnits.get('venus:fruit'),sparks:document.querySelectorAll('.feel-ui-particles i:not([hidden])').length})`));}
    assert.ok(new Set(result.production.map(p=>p.progress)).size>1);assert.ok(result.production.some(p=>p.sparks>0));
    await screenshot('compact-hud');
    // Nine single upgrades discover Banana but do not shake; the tenth does.
    await evaluate(`(()=>{const buy=document.querySelector('[data-upgrade="value"] .buy-button');for(let i=0;i<9;i++)buy.click();})()`);
    await pause(100);
    result.nineUpgrades=await evaluate(`({level:window.__cosmicQA.simulation.planets.venus.departments.fruit.value,shakes:[...window.__cosmicQA.__shakes]})`);
    assert.equal(result.nineUpgrades.level,10);assert.deepEqual(result.nineUpgrades.shakes,[]);
    await evaluate(`document.querySelector('[data-upgrade="value"] .buy-button').click()`);
    await pause(100);
    result.product=await evaluate(`(()=>{const s=window.__cosmicQA;return{level:s.simulation.planets.venus.departments.fruit.value,notice:document.querySelector('#discovery').textContent,shakes:s.__shakes,stat:document.querySelector('[data-upgrade="value"] .upgrade-improvement').textContent,animations:document.getAnimations().length,uiParticles:document.querySelectorAll('.feel-ui-particles i:not([hidden])').length,waves:s.feel.waves.length};})()`);
    assert.ok(await evaluate('window.__goalSparks>0'),'An actual upgrade must spark the goal progress bar');
    assert.equal(await evaluate(`document.querySelector('#goal-percent').textContent`),'44%');
    assert.equal(result.product.level,11);assert.match(result.product.notice,/NEW PRODUCT UNLOCKED/);assert.match(result.product.notice,/Banana/);
    assert.ok(result.product.shakes.includes(FEEL.product.shake));assert.ok(result.product.uiParticles>0);assert.ok(result.product.waves>0);
    await screenshot('product-unlock');await pause(600);
    result.settled=await evaluate(`({cash:document.querySelector('#cash').textContent,actual:window.__cosmicQA.simulation.money,stat:document.querySelector('[data-upgrade="value"] .upgrade-improvement').textContent})`);
    assert.equal(result.settled.cash,formatMoney(result.settled.actual));
    assert.ok(await evaluate(`Math.max(...window.__cosmicQA.__shakePixels)>0.3`),'Product unlock must visibly displace the rendered camera');
    await evaluate(`document.querySelectorAll('.bulk-controls button')[1].click()`);
    // Open a department using its real purchase handler, then return to Fresh Picks.
    await evaluate(`(()=>{const s=window.__cosmicQA;s.simulation.planets.venus.departments.fruit.value=25;s.__shakePixels=[];s.ui.update();[...document.querySelectorAll('.department-tabs button')].find(b=>b.textContent==='Golden Crust').click();document.querySelector('.department-controls>.buy-button').click();})()`);
    await pause(100);
    result.department=await evaluate(`(()=>{const s=window.__cosmicQA;return{owned:s.simulation.planets.venus.departments.bakery.owned,shakes:[...s.__shakes],pixels:Math.max(...s.__shakePixels),dock:document.querySelector('.planet-panel').getBoundingClientRect().top};})()`);
    assert.equal(result.department.owned,true);assert.ok(result.department.shakes.includes(FEEL.department.shake));assert.ok(result.department.pixels>0.3);
    await pause(250);
    const departmentShakes=await evaluate(`window.__cosmicQA.__shakes.length`);
    await evaluate(`window.__cosmicQA.ui.selectPlanet('venus');document.querySelectorAll('.department-tabs button')[1].click();window.__cosmicQA.ui.selectPlanet('venus');`);
    assert.equal(await evaluate(`window.__cosmicQA.__shakes.length`),departmentShakes,'Viewing a department must not replay its shake');
    // Purchase stat and button effects are coalesced; rapid speed upgrades cannot leak animations.
    await evaluate(`(()=>{const button=document.querySelector('[data-upgrade="speed"] .buy-button');for(let i=0;i<15;i++)button.click();})()`);
    await pause(300);
    result.bulk=await evaluate(`({animations:document.getAnimations().length,uiParticles:document.querySelectorAll('.feel-ui-particles i').length,worldParticles:window.__cosmicQA.feel.particles.length})`);
    assert.ok(result.bulk.animations<35);assert.ok(result.bulk.uiParticles<=24);assert.ok(result.bulk.worldParticles<=48);
    await pause(600);
    // Seed only prerequisite state in this isolated QA profile, then establish Mars
    // through its actual buy button. No synthetic unlock/delivery events are emitted.
    await evaluate(`(()=>{const s=window.__cosmicQA;s.simulation.planets.venus.departments.fruit.value=100;s.simulation.planets.venus.departments.bakery.owned=true;s.simulation.planets.venus.departments.bakery.value=75;s.simulation.planets.venus.transport=5;s.ui.selectPlanet('mars');s.__shakes=[];})()`);
    await evaluate(`document.querySelector('.planet-unlock').click()`);await pause(100);
    result.planet=await evaluate(`(()=>{const s=window.__cosmicQA;return{owned:s.simulation.planets.mars.owned,notice:document.querySelector('#discovery').textContent,shakes:s.__shakes,waves:s.feel.waves.length,particles:s.feel.particles.length};})()`);
    assert.equal(result.planet.owned,true);assert.match(result.planet.notice,/NEW PLANET ESTABLISHED/);assert.ok(result.planet.shakes.includes(FEEL.planet.shake));
    await screenshot('planet-unlock');await pause(3600);
    const beforeSelection=await evaluate('window.__cosmicQA.__shakes.length');
    await evaluate(`window.__cosmicQA.ui.selectPlanet('venus');window.__cosmicQA.ui.selectPlanet('mars')`);
    assert.equal(await evaluate('window.__cosmicQA.__shakes.length'),beforeSelection);
    assert.equal(await evaluate('document.querySelector("#discovery").hidden'),true,'Viewing a discovered planet must not replay the celebration');
    await evaluate(`window.__cosmicQA.ui.selectPlanet('venus')`);
    await evaluate(`(()=>{const s=window.__cosmicQA;s.simulation.money=1e12;s.simulation.planets.venus.departments.fruit.speed=1;s.ui.update();})()`);
    result.upgrades=[];
    for(const kind of ['value','speed','transport','engine']) {
        const purchase=await evaluate(`(()=>{const button=document.querySelector('[data-upgrade="${kind}"] .buy-button');const ready=!!button&&!button.disabled;button?.scrollIntoView({block:'center'});button?.click();return ready;})()`);
        assert.equal(purchase,true,`${kind} upgrade should be affordable in the fixture`);await pause(40);
        const count=await evaluate(`document.querySelectorAll('.feel-ui-particles i:not([hidden])').length`);
        assert.ok(count>=6,`${kind} purchase must show particles`);result.upgrades.push({kind,particles:count});
    }
    result.upgradeDock=await evaluate(`(()=>{const rect=el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};return{cards:[...document.querySelectorAll('.upgrade-unit')].map(rect),product:rect(document.querySelector('.dock-product')),tabs:rect(document.querySelector('.department-tabs')),dock:rect(document.querySelector('.planet-panel')),accordion:!!document.querySelector('details.engine-controls')};})()`);
    assert.equal(result.upgradeDock.cards.length,4);
    assert.equal(result.upgradeDock.accordion,false);
    assert.ok(result.upgradeDock.cards.every(card=>Math.abs(card.y-result.upgradeDock.cards[0].y)<1&&card.height>=155&&card.right<=1440));
    for(const card of result.upgradeDock.cards)assert.ok(Math.abs(card.bottom-result.upgradeDock.tabs.bottom)<2,'All upgrade cards should align with the department tabs');
    assert.ok(Math.abs(result.upgradeDock.product.bottom-result.upgradeDock.tabs.bottom)<2,'Product progress should align with the department tabs');
    await screenshot('all-upgrade-particles');
    // Cross a special product milestone through its normal value upgrade.
    await evaluate(`(()=>{const s=window.__cosmicQA;s.simulation.planets.venus.departments.fruit.value=149;s.simulation.planets.venus.departments.fruit.mastery=0;s.ui.selectPlanet('venus');document.querySelector('.bulk-controls button').click();})()`);
    const bonusBefore=await evaluate(`({prediction:window.__cosmicQA.simulation.product('venus','fruit',150).price,preview:document.querySelector('.discovery-progress span').textContent})`);
    await evaluate(`document.querySelector('[data-upgrade="value"] .buy-button').click()`);await pause(200);
    result.automaticBonus=await evaluate(`({mastery:window.__cosmicQA.simulation.planets.venus.departments.fruit.mastery,price:window.__cosmicQA.simulation.product('venus','fruit').price,card:!!document.querySelector('[data-upgrade="breakthrough"]')})`);
    assert.equal(result.automaticBonus.mastery,1);near(result.automaticBonus.price,bonusBefore.prediction);assert.equal(result.automaticBonus.card,false);assert.match(bonusBefore.preview,/Next discovery \u00d7/);
    await screenshot('automatic-product-bonus');
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await pause(500);
    result.phone=await evaluate(`(()=>{const elements=[...document.querySelectorAll('.hud-readouts>div,.hud-actions button')];return elements.map(el=>{const r=el.getBoundingClientRect();return{label:el.textContent,inside:r.left>=0&&r.right<=innerWidth&&r.top>=0,top:r.top,left:r.left,right:r.right,bottom:r.bottom};});})()`);
    assert.ok(result.phone.every(r=>r.inside));
    const moneyBox=result.phone[0],settingsButton=result.phone[2];assert.ok(moneyBox.right<settingsButton.left);
    assert.ok(await evaluate(`document.querySelector('.space-stage').getBoundingClientRect().height>innerHeight*.32`),'Phone map must stay readable');
    assert.ok(await evaluate(`Math.abs(document.querySelector('.planet-panel').getBoundingClientRect().bottom-innerHeight)<2`),'Planet panel must reach the bottom');
    await evaluate(`document.querySelector('#planet-panel').scrollTop=0;document.querySelector('#discovery').hidden=true;`);await pause(100);
    await screenshot('compact-hud-phone');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await pause(250);

    // Both historical systems share one map. Seed research/discovery only in this
    // isolated profile, then use real pointer selection on the outer frontier.
    assert.equal(await evaluate(`(async()=>{const s=window.__cosmicQA,url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/data.js')).name;const {researchById}=await import(url);const known=new Set(s.simulation.researched);const add=id=>{researchById[id].requires.forEach(add);known.add(id);};add('curvature');s.simulation.researched=[...known];s.simulation.planets.europa.owned=true;s.ui.selectPlanet('venus');return s.save();})()`),true,'Shared-map fixture must remain a valid, reloadable save');
    await pause(500);
    result.unified=await bounds();
    assert.equal(result.unified.length,7);
    assert.ok(result.unified.every(node=>node.inside),'All discovered worlds and their names should fit the shared map');
    await screenshot('unified-map-bottom-dock');
    await clickPlanet('aurora');
    assert.equal(await evaluate(`window.__cosmicQA.ui.selectedPlanet`),'aurora');
    assert.equal(await evaluate(`document.querySelector('.planet-panel').dataset.view`),'locked');
    await screenshot('locked-planet-bottom-dock');
    await clickPlanet('earth');
    assert.equal(await evaluate(`document.querySelector('.planet-panel').dataset.view`),'headquarters');
    await screenshot('headquarters-bottom-dock');
    await evaluate(`window.__cosmicQA.ui.selectPlanet('venus')`);

    // Settings are real controls and persist independently from the corporation save.
    await evaluate(`document.querySelector('#data-open').click();const select=document.querySelector('#particle-intensity');select.value='off';select.dispatchEvent(new Event('change'));const shake=document.querySelector('#screen-shake');shake.checked=false;shake.dispatchEvent(new Event('change'));`);
    result.preferences=await evaluate(`JSON.parse(localStorage.getItem('cosmic-presentation'))`);
    assert.equal(result.preferences.shake,false);assert.equal(result.preferences.particles,'off');await screenshot('effects-settings');
    await evaluate(`document.querySelector('#modal-close').click();window.__cosmicQA.ui.selectPlanet('venus')`);
    await pause(1200);
    const prior=await evaluate('window.__cosmicQA.__shakes.length');
    // Next actual product unlock, with both shake and particles disabled.
    await evaluate(`document.querySelector('[data-upgrade="value"] .buy-button').click()`);await pause(150);
    result.off=await evaluate(`({shakes:window.__cosmicQA.__shakes.length,worldParticles:window.__cosmicQA.feel.particles.length,uiParticles:document.querySelectorAll('.feel-ui-particles i:not([hidden])').length})`);
    assert.equal(result.off.shakes,prior);assert.equal(result.off.worldParticles,0);assert.equal(result.off.uiParticles,0);
    await evaluate(`(()=>{document.querySelector('#data-open').click();const select=[...document.querySelectorAll('.settings-section select')][0];select.value='reduced';select.dispatchEvent(new Event('change'));document.querySelector('#modal-close').click();})()`);
    await pause(150);assert.equal(await evaluate('window.__cosmicQA.cameras.main.shakeEffect.isRunning'),false);
    // Follow system respects OS reduced motion; explicit Normal can override it.
    await evaluate(`(()=>{document.querySelector('#data-open').click();const selects=document.querySelectorAll('.settings-section select');selects[0].value='system';selects[0].dispatchEvent(new Event('change'));selects[1].value='high';selects[1].dispatchEvent(new Event('change'));const shake=document.querySelector('#screen-shake');shake.checked=true;shake.dispatchEvent(new Event('change'));document.querySelector('#modal-close').click();})()`);
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await pause(100);
    const priorReduced=await evaluate('window.__cosmicQA.__shakes.length');
    await evaluate(`(()=>{const s=window.__cosmicQA;s.simulation.money=1e12;if(!s.simulation.buyUpgrade('venus','fruit','value',100))throw Error('Test purchase failed');s.ui.processEvents(s.simulation.drainEvents());s.ui.update();})()`);await pause(150);
    result.systemReduced=await evaluate(`({shakes:window.__cosmicQA.__shakes.length,particles:window.__cosmicQA.feel.particles.length,waves:window.__cosmicQA.feel.waves.length,animations:document.getAnimations().length,uiParticles:document.querySelectorAll('.feel-ui-particles i:not([hidden])').length})`);
    assert.equal(result.systemReduced.shakes,priorReduced);assert.equal(result.systemReduced.particles,0);assert.equal(result.systemReduced.waves,0);assert.equal(result.systemReduced.uiParticles,0);assert.equal(result.systemReduced.animations,0);

    await evaluate(`document.querySelector('#data-open').click();[...document.querySelectorAll('button')].find(b=>b.textContent==='Enable effects').click();document.querySelector('#modal-close').click();document.querySelector('[data-upgrade="speed"] .buy-button').click();`);await pause(50);
    result.explicitNormal=await evaluate(`({mode:window.__cosmicQA.ui.settings.intensity,osReduced:matchMedia('(prefers-reduced-motion: reduce)').matches,uiParticles:document.querySelectorAll('.feel-ui-particles i:not([hidden])').length})`);
    assert.equal(result.explicitNormal.mode,'normal');assert.equal(result.explicitNormal.osReduced,true);assert.ok(result.explicitNormal.uiParticles>0);
    await send('Page.navigate',{url:'about:blank'});
    assert.deepEqual(errors,[]);result.errors=errors;
    await writeFile(`${output}/juice-results.json`,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
} catch(error) {console.log(JSON.stringify({result,errors,state:await evaluate("({settings:window.__cosmicQA?.ui.settings,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,hidden:document.hidden,drag:window.__cosmicQA?.drag,shakes:window.__cosmicQA?.__shakes})")}));await screenshot('failure');throw error;}
finally {ws.close();await fetch(`http://localhost:9223/json/close/${page.id}`);}
