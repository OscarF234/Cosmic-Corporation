// Optional browser QA, no runtime dependencies. Start an isolated headless Chrome
// with --remote-debugging-port=9223 before running this script.
import { writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const output = process.env.COSMIC_QA_DIR || 'art/qa';
const base = process.env.COSMIC_QA_BASE || 'http://localhost:8080';
await mkdir(output, { recursive: true });
const page = await fetch(`http://localhost:9223/json/new?${base}`, { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(page.webSocketDebuggerUrl), pending = new Map(), errors = [];
let sequence = 0;
ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) { const entry = pending.get(message.id); pending.delete(message.id); message.error ? entry.reject(message.error) : entry.resolve(message.result); }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
};
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }));
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++sequence; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const waitFor=async expression=>{for(let i=0;i<40;i++){if(await evaluate(expression))return;await pause(100);}throw new Error(`Timed out: ${expression}`);};
const screenshot = async name => { const { data } = await send('Page.captureScreenshot', { format: 'png' }); await writeFile(`${output}/${name}.png`, Buffer.from(data, 'base64')); };
const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const reloadWithSave = async save => {
    const source=save?`localStorage.setItem('cosmic-corporation-save-v1',${JSON.stringify(JSON.stringify(save))})`:`localStorage.removeItem('cosmic-corporation-save-v1')`;
    const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source});
    await send('Page.reload');await pause(1800);await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
};
const result = {};
try {
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: base }); await pause(3500);
    // This script uses the isolated cosmic-qa Chrome profile, never a player tab.
    await reloadWithSave(null);
    result.initial = await evaluate(`({title:document.title,canvas:!!document.querySelector('canvas'),cash:document.querySelector('#cash')?.textContent,product:document.querySelector('.product-copy h3')?.textContent,overflow:document.documentElement.scrollWidth>innerWidth})`);
    await screenshot('cosmic-desktop');
    if(process.env.COSMIC_QA_ART){
        await click('#data-open');await click('.art-preview-open');await waitFor(`Array.from(document.querySelectorAll('.art-preview-item img')).every(i=>i.complete&&i.naturalWidth===512)`);
        result.artPreview=await evaluate(`({images:document.querySelectorAll('.art-preview-item img').length,large:Array.from(document.querySelectorAll('.art-preview-row')[0].querySelectorAll('img')).map(i=>i.width),small:Array.from(document.querySelectorAll('.art-preview-row')[1].querySelectorAll('img')).map(i=>i.width),background:document.querySelector('.art-style-preview').dataset.background})`);
        await screenshot('art-preview-navy');await click('.art-preview-tools [data-background="light"]');await screenshot('art-preview-light');
        await click('.art-preview-tools [data-background="checker"]');await screenshot('art-preview-transparency');await click('#modal-close');
        await click('.discovery-progress button');await pause(200);await screenshot('art-collection');
        result.collection=await evaluate(`({count:document.querySelectorAll('.collection-item').length,apple:document.querySelector('.collection-item img').getAttribute('src'),locked:document.querySelectorAll('.collection-item.unknown').length})`);await click('#modal-close');
        result.panels=[];
        for(const [id,planet,department] of [['apple','venus','fruit'],['pineapple','venus','fruit'],['croissant','venus','bakery'],['beef-steak','mars','meat'],['running-shoes','europa','footwear'],['crystal-dragon-fruit','venus','fruit']]){
            const fixture=await evaluate(`(async()=>{const {CosmicSimulation}=await import('/src/cosmic/simulation.js');const {captureCosmicSave}=await import('/src/cosmic/save.js');const {departmentById}=await import('/src/cosmic/data.js');const s=new CosmicSimulation();s.money=1e30;s.buyPlanet('${planet}');s.buyDepartment('${planet}','${department}');const p=departmentById['${department}'].catalog.find(p=>p.id==='${id}');s.planets['${planet}'].departments['${department}'].value=p.unlockLevel;s.remember('${department}',p.id);return captureCosmicSave(s);})()`);
            await reloadWithSave(fixture);await click(`[data-planet="${planet}"]`);
            await evaluate(`Array.from(document.querySelectorAll('.department-tabs button')).find(b=>b.textContent===${JSON.stringify({fruit:'Fresh Picks',bakery:'Golden Crust',meat:'Primal Cuts',footwear:'Sole Society'}[department])}).click()`);
            await waitFor(`document.querySelector('.product-hero img').complete`);await screenshot(`panel-${id}`);
            const panel=await evaluate(`({name:document.querySelector('.product-copy h3').textContent,src:document.querySelector('.product-hero img').getAttribute('src'),width:document.querySelector('.product-hero img').naturalWidth,label:document.querySelector('.art-source').textContent})`);
            assert.match(panel.src,new RegExp('products-v2/'+id+'\\.png$'));assert.equal(panel.width,512);result.panels.push(panel);
        }
        await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await pause(300);await click('#data-open');await click('.art-preview-open');await screenshot('art-preview-mobile');
        result.mobile=await evaluate(`({width:innerWidth,pageOverflow:document.documentElement.scrollWidth>innerWidth,modalScroll:document.querySelector('#modal-body').scrollWidth>document.querySelector('#modal-body').clientWidth})`);
        assert.equal(result.artPreview.images,12);assert.deepEqual(result.artPreview.large,[160,160,160,160,160,160]);assert.deepEqual(result.artPreview.small,[64,64,64,64,64,64]);assert.equal(result.collection.count,50);assert.equal(result.collection.locked,49);assert.equal(result.mobile.width,390);assert.equal(result.mobile.pageOverflow,false);assert.deepEqual(errors,[]);
        console.log(JSON.stringify({...result,errors},null,2));ws.close();await fetch(`http://localhost:9223/json/close/${page.id}`);process.exit(0);
    }
    // Click the observed Earth center in the actual Phaser canvas.
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:515,y:458,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:515,y:458,button:'left',clickCount:1});
    result.canvasSelection=await evaluate(`document.querySelector('#planet-panel h2').textContent`);await click('[data-planet="venus"]');
    await pause(9000);
    result.delivery = await evaluate(`({cash:document.querySelector('#cash').textContent,income:document.querySelector('#income').textContent})`);
    await click('.upgrade-pair .buy-button'); await pause(300);
    result.upgrade = await evaluate(`({level:document.querySelector('.upgrade-heading small').textContent,cash:document.querySelector('#cash').textContent})`);
    await click('#research-open'); await pause(300); await screenshot('cosmic-research');
    result.research = await evaluate(`({cards:document.querySelectorAll('.research-node').length,title:document.querySelector('#modal-title').textContent})`);
    await click('#modal-close');
    await click('[data-planet="mars"]'); await pause(300);
    result.selection = await evaluate(`document.querySelector('.planet-title h2').textContent`);
    await click('[data-planet="venus"]');
    if(process.env.COSMIC_QA_RELEASE){
        assert.equal(result.initial.cash,'$25');assert.equal(result.initial.canvas,true);assert.equal(result.canvasSelection,'The bigger picture');assert.equal(result.selection,'Mars');assert.deepEqual(errors,[]);
        console.log(JSON.stringify({...result,errors,release:true},null,2));
        ws.close();await fetch(`http://localhost:9223/json/close/${page.id}`);process.exit(0);
    }
    await reloadWithSave(await evaluate(`(async()=>{const {CosmicSimulation}=await import('/src/cosmic/simulation.js');const {captureCosmicSave}=await import('/src/cosmic/save.js');const s=new CosmicSimulation();s.money=1000000;return captureCosmicSave(s);})()`));
    for(let i=0;i<4;i++)await click('[data-upgrade="value"] .buy-button');
    await pause(200);await screenshot('cosmic-product-unlock');
    result.discovery=await evaluate(`({name:document.querySelector('.product-copy h3').textContent,toast:document.querySelector('#discovery strong')?.textContent,art:document.querySelector('.product-hero img').getAttribute('src'),level:document.querySelector('[data-upgrade="value"] small').textContent})`);
    await click('[data-upgrade="speed"] .buy-button');await click('[data-upgrade="transport"] .buy-button');
    await click('.discovery-progress button');await pause(150);await screenshot('cosmic-collection');
    result.collection=await evaluate(`({items:document.querySelectorAll('.collection-item').length,unknown:document.querySelectorAll('.collection-item.unknown').length})`);
    await click('#modal-close');await click('#research-open');await click('[data-research="production"] button');await pause(200);
    result.researched=await evaluate(`document.querySelector('[data-research="production"]').classList.contains('researched')`);await click('#modal-close');
    await click('[data-planet="mars"]');await click('.planet-unlock');await pause(200);await screenshot('cosmic-mars');
    result.mars=await evaluate(`({product:document.querySelector('.product-copy h3').textContent,art:document.querySelector('.product-hero img').getAttribute('src')})`);
    await click('[data-planet="venus"]');await evaluate(`document.querySelectorAll('.department-tabs button')[1].click()`);await click('.department-controls>.buy-button');
    await evaluate(`document.querySelectorAll('.bulk-controls button')[1].click()`);
    for(let i=0;i<3;i++)await click('[data-upgrade="value"] .buy-button');await pause(200);await screenshot('cosmic-bakery');
    result.bakery=await evaluate(`document.querySelector('.product-copy h3').textContent`);
    await send('Page.reload');await pause(1800);
    result.reload=await evaluate(`({level:document.querySelector('[data-upgrade="value"] small').textContent,save:JSON.parse(localStorage.getItem('cosmic-corporation-save-v1')).state.researched})`);
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await pause(600);
    await screenshot('cosmic-mobile');
    result.mobile = await evaluate(`({viewport:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,panelWidth:document.querySelector('#planet-panel').clientWidth,canvas:document.querySelector('canvas').getBoundingClientRect().toJSON()})`);
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await reloadWithSave(await evaluate(`(async()=>{const {CosmicSimulation}=await import('/src/cosmic/simulation.js');const {captureCosmicSave}=await import('/src/cosmic/save.js');const s=new CosmicSimulation();s.money=1e9;s.buyPlanet('mars');s.buyPlanet('europa');for(const id of ['production','materials','capacity','drives','charter','catalog','infrastructure'])s.buyResearch(id);return captureCosmicSave(s);})()`));
    await click('#research-open');await click('[data-research="curvature"] button');await click('#modal-close');
    result.curvature=await evaluate(`({enabled:!document.querySelector('[data-system="asterion"]').disabled,cash:document.querySelector('#cash').textContent})`);
    await click('[data-system="asterion"]');await click('.planet-unlock');await pause(400);await screenshot('cosmic-interstellar');
    result.asterion=await evaluate(`({name:document.querySelector('.planet-title h2').textContent,product:document.querySelector('.product-copy h3').textContent})`);
    await click('#data-open');
    await evaluate(`(()=>{const f=document.querySelector('input[type=file]'),d=new DataTransfer();d.items.add(new File(['{}'],'invalid.json',{type:'application/json'}));f.files=d.files;f.dispatchEvent(new Event('change'));})()`);await waitFor(`document.querySelector('#notice').classList.contains('is-error')`);
    result.invalidImport=await evaluate(`document.querySelector('#notice').classList.contains('is-error')`);
    await evaluate(`(()=>{const f=document.querySelector('input[type=file]'),d=new DataTransfer();d.items.add(new File([localStorage.getItem('cosmic-corporation-save-v1')],'valid.json',{type:'application/json'}));f.files=d.files;f.dispatchEvent(new Event('change'));})()`);await waitFor(`document.querySelector('#modal-title').textContent==='Review save import'`);
    result.importReview=await evaluate(`document.querySelector('#modal-title').textContent`);await click('#modal-body>.buy-button');
    await click('#data-open');await evaluate(`(()=>{const s=document.querySelector('.settings-section select');s.value='reduced';s.dispatchEvent(new Event('change'));})()`);
    result.reduced=await evaluate(`document.querySelector('#app').dataset.effects`);await click('#modal-close');
    await reloadWithSave(await evaluate(`(async()=>{const {CosmicSimulation}=await import('/src/cosmic/simulation.js');const {captureCosmicSave}=await import('/src/cosmic/save.js');const s=new CosmicSimulation();s.money=1e9;s.buyPlanet('mars');s.buyPlanet('europa');for(const id of ['production','materials','capacity','drives','charter','catalog','infrastructure','curvature','commerce'])s.buyResearch(id);for(const p of ['aurora','cinder','elysium'])s.buyPlanet(p);s.stats.runEarned=1e7;s.stats.earned=1e7;return captureCosmicSave(s);})()`));
    await click('#data-open');await evaluate(`Array.from(document.querySelectorAll('#modal-body>button')).find(b=>b.textContent.includes('Galaxy charter')).click()`);await screenshot('cosmic-prestige-review');
    result.prestigeReview=await evaluate(`({resets:document.querySelector('.prestige-columns').textContent,enabled:!document.querySelector('#modal-body>.buy-button').disabled})`);
    await click('#modal-body>.buy-button');await pause(100);
    result.prestige=await evaluate(`({galaxy:document.querySelector('#galaxy-title').textContent,cash:document.querySelector('#cash').textContent,product:document.querySelector('.product-copy h3').textContent})`);
    result.errors = errors;
    console.log(JSON.stringify(result, null, 2));
    assert.equal(result.initial.canvas,true);assert.equal(result.initial.cash,'$25');assert.equal(result.selection,'Mars');assert.equal(result.canvasSelection,'The bigger picture');
    assert.equal(result.discovery.name,'Banana');assert.equal(result.discovery.toast,'Banana');assert.match(result.discovery.art,/banana\.png$/);
    assert.equal(result.collection.items,50);assert.equal(result.researched,true);assert.equal(result.mars.product,'Chicken Breast');assert.equal(result.bakery,'Croissant');
    assert.equal(result.mobile.viewport,390);assert.equal(result.mobile.overflow,false);assert.equal(result.curvature.enabled,true);assert.equal(result.asterion.name,'Aurora');
    assert.equal(result.invalidImport,true);assert.equal(result.importReview,'Review save import');assert.equal(result.reduced,'reduced');assert.equal(result.prestigeReview.enabled,true);assert.match(result.prestige.galaxy,/GALAXY 2/);assert.equal(result.prestige.cash,'$25');
    assert.deepEqual(errors,[]);
} finally { ws.close(); await fetch(`http://localhost:9223/json/close/${page.id}`); }
