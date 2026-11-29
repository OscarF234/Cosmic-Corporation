// Uses the dedicated QA browser, in a new tab and isolated localhost origin.
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const base = process.env.COSMIC_ALERT_QA_BASE ?? 'http://127.0.0.1:8110';
const page = await fetch(`http://127.0.0.1:9223/json/new?${base}`, { method: 'PUT' }).then(response => response.json());
const ws = new WebSocket(page.webSocketDebuggerUrl), pending = new Map(), errors = [];
let sequence = 0;
ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
        const request = pending.get(message.id);
        pending.delete(message.id);
        message.error ? request.reject(message.error) : request.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
};
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }));
const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
try {
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    // Reset only the dedicated QA origin, so repeat runs start with the same
    // fixture rather than a previous QA run's autosave.
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true,intensity:'reduced',volume:0}));` });
    await send('Page.navigate', { url: base });
    for (let attempt = 0; attempt < 100; attempt++) {
        if (await evaluate(`!!document.querySelector('[data-upgrade="value"] button')`)) break;
        await pause(100);
    }
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__alertQA=this;return step.apply(this,args);};})()`);
    for (let attempt = 0; attempt < 60; attempt++) {
        if (await evaluate('!!window.__alertQA')) break;
        await pause(100);
    }
    assert.equal(await evaluate('!!window.__alertQA'), true);
    const setMoney = async money => {
        await evaluate(`(()=>{const s=window.__alertQA;s.step=()=>{};s.simulation.money=${money};s.ui.update();})()`);
        await pause(120);
    };
    await setMoney(0);
    assert.equal(await evaluate(`document.querySelector('[data-upgrade="value"] button').dataset.affordable`), 'false');
    assert.equal(await evaluate(`window.__alertQA.nodes.get('venus').badge.visible`), false);
    await setMoney(3);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-upgrade="value"] button'),'::after').content`), '"!"');
    assert.equal(await evaluate(`window.__alertQA.nodes.get('venus').badge.visible`), true);
    await evaluate(`window.__alertQA.simulation.planets.venus.departments.fruit.value=25`);
    await setMoney(150);
    assert.equal(await evaluate(`[...document.querySelectorAll('.department-tabs button')].find(b=>b.textContent==='Golden Crust').dataset.affordable`), 'true');
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('#research-open'),'::after').content`), '"!"');
    const layout = () => evaluate(`(()=>{const settings=document.querySelector('#data-open').getBoundingClientRect(),research=document.querySelector('#research-open').getBoundingClientRect();return{settingsHeight:settings.height,researchHeight:research.height,stacked:research.top>=settings.bottom,overflow:document.documentElement.scrollWidth>innerWidth};})()`);
    const desktop = await layout();
    assert.ok(desktop.settingsHeight >= 48 && desktop.researchHeight >= 48 && desktop.stacked);
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
    await pause(300);
    const mobile = await layout();
    assert.ok(mobile.settingsHeight >= 44 && mobile.researchHeight >= 44 && mobile.stacked && !mobile.overflow);
    const output = await mkdtemp(join(tmpdir(), 'cosmic-alerts-'));
    const screenshot = await send('Page.captureScreenshot', { format: 'png' });
    const screenshotPath = join(output, 'mobile.png');
    await writeFile(screenshotPath, Buffer.from(screenshot.data, 'base64'));
    await evaluate(`document.querySelector('#research-open').click()`);
    const researchLayout = () => evaluate(`(()=>{const rows=[...document.querySelectorAll('.research-list .research-row')];return{count:rows.length,tree:!!document.querySelector('.research-board,.research-links'),width:rows[0].getBoundingClientRect().width,height:rows[0].getBoundingClientRect().height,enabled:rows.map(row=>!row.querySelector('button').disabled),overflow:document.querySelector('#modal-body').scrollWidth>document.querySelector('#modal-body').clientWidth};})()`);
    const mobileResearch = await researchLayout();
    assert.equal(mobileResearch.count, 10);
    assert.equal(mobileResearch.tree, false);
    assert.equal(mobileResearch.overflow, false);
    assert.deepEqual(mobileResearch.enabled, [true, ...Array(9).fill(false)]);
    const researchMobile = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(output, 'research-mobile.png'), Buffer.from(researchMobile.data, 'base64'));
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await pause(150);
    const desktopResearch = await researchLayout();
    assert.ok(desktopResearch.width > 600 && desktopResearch.height < 180 && !desktopResearch.overflow);
    await evaluate(`document.querySelector('.research-row button').click();window.__alertQA.simulation.money=1e30;window.__alertQA.ui.update()`);
    assert.deepEqual((await researchLayout()).enabled, [false, true, ...Array(8).fill(false)]);
    const researchDesktop = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(output, 'research-desktop.png'), Buffer.from(researchDesktop.data, 'base64'));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ desktop, mobile, mobileResearch, desktopResearch, errors, screenshotPath }, null, 2));
} finally {
    ws.close();
    await fetch(`http://127.0.0.1:9223/json/close/${page.id}`);
}
