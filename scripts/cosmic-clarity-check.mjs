// Isolated QA origin/profile. Never reads or replaces a player's save.
import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const base='http://127.0.0.1:8114';
const page=await fetch(`http://127.0.0.1:9223/json/new?${base}`,{method:'PUT'}).then(r=>r.json());
const ws=new WebSocket(page.webSocketDebuggerUrl),pending=new Map(),errors=[];let id=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
const send=(method,params={})=>new Promise((resolve,reject)=>{const sequence=++id;pending.set(sequence,{resolve,reject});ws.send(JSON.stringify({id:sequence,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const output=await mkdtemp(join(tmpdir(),'cosmic-clarity-'));
try {
    await send('Runtime.enable');await send('Page.enable');await send('Page.bringToFront');
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.removeItem('cosmic-corporation-save-v1');localStorage.removeItem('cosmic-corporation-save-v1-backup');localStorage.setItem('cosmic-presentation',JSON.stringify({muted:true,intensity:'reduced'}));`});
    await send('Page.navigate',{url:base});
    for(let i=0;i<100;i++){if(await evaluate(`!!document.querySelector('.product-hero img')`))break;await pause(100);}
    await evaluate(`(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/cosmic/SpaceScene.js')).name;const {CosmicScene}=await import(url);const step=CosmicScene.prototype.step;CosmicScene.prototype.step=function(...args){window.__clarityQA=this;return step.apply(this,args);};})()`);
    for(let i=0;i<60;i++){if(await evaluate('!!window.__clarityQA'))break;await pause(100);}
    await evaluate('window.__clarityQA.step=()=>{};true');
    const layouts=[];
    for(const [width,height] of [[1920,1080],[1440,900],[1280,720],[1024,768],[390,844]]) {
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await pause(350);
        const layout=await evaluate(`(()=>{
            const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
            const panel=document.querySelector('.planet-panel');
            return {width:innerWidth,height:innerHeight,panel:rect('.planet-panel'),product:rect('.product-hero img'),
                discovery:rect('.discovery-progress'),goal:rect('#next-goal'),actions:rect('.hud-actions'),
                cashSize:getComputedStyle(document.querySelector('#cash')).fontSize,incomeSize:getComputedStyle(document.querySelector('#income')).fontSize,
                productSize:getComputedStyle(document.querySelector('.product-copy h3')).fontSize,
                panelScroll:{width:panel.scrollWidth,height:panel.scrollHeight,clientWidth:panel.clientWidth,clientHeight:panel.clientHeight},
                trackHeight:rect('.progress-track').height,productionHeight:rect('.production-track').height,
                preview:rect('.next-product-preview'),
                cards:[...document.querySelectorAll('.upgrade-pair > .upgrade-unit, .logistics-controls > .upgrade-unit')].map(n=>({width:n.getBoundingClientRect().width,scroll:n.scrollWidth,client:n.clientWidth})),
                upgrades:[...document.querySelectorAll('[data-upgrade]')].map(n=>n.dataset.upgrade),bulk:!!document.querySelector('.bulk-controls'),
                reward:document.querySelector('.discovery-reward').textContent,
                silhouette:{filter:getComputedStyle(document.querySelector('.next-product-silhouette')).filter,src:document.querySelector('.next-product-silhouette').src},
                stats:[...document.querySelectorAll('.planet-summary small')].map(n=>n.textContent)};
        })()`);
        layouts.push(layout);
        const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(output,`${width}x${height}.png`),Buffer.from(shot.data,'base64'));
        assert.deepEqual(layout.stats,['PLANET EARNINGS']);assert.equal(layout.silhouette.filter,'brightness(0)');
        assert.deepEqual(layout.upgrades,['value','packaging']);assert.equal(layout.bulk,false);
        assert.ok(layout.goal.right<=layout.actions.x||layout.goal.y>=layout.actions.bottom,'Quest/actions must not overlap');
        assert.ok(layout.trackHeight>=8&&layout.trackHeight<=12&&layout.productionHeight>=6&&layout.productionHeight<=10,'Progress bars should stay slim');
        assert.ok(layout.preview.width<=36,'Next-product preview should fit neatly beside the bar');
        if(width>=1024) {
            assert.ok(layout.panel.height<=310,'Dock should preserve the map area');
            assert.ok(layout.product.height>=170&&layout.product.height<=220,'Artwork should be a prominent centered column');
            assert.ok(layout.panelScroll.height<=layout.panelScroll.clientHeight+2,`Core dock content should fit without scrolling: ${JSON.stringify(layout)}`);
            assert.ok(layout.panelScroll.width<=layout.panelScroll.clientWidth+2,'Dock columns should fit without horizontal scrolling');
            assert.ok(layout.cards.every(c=>c.width>=140&&c.scroll<=c.client+1),'Upgrade cards need comfortable width without clipped values');
        }
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    const reward=await evaluate(`(()=>{const scene=window.__clarityQA,s=scene.simulation;s.money=10000;s.planets.venus.departments.fruit.value=9;
        s.buyUpgrade('venus','fruit','level');const events=s.drainEvents(),product=events.find(e=>e.kind==='product');scene.ui.processEvents(events);scene.ui.update();
        return {event:product.discoveryReward,announcement:document.querySelector('#discovery').textContent,currentLevel:document.querySelector('.product-level').textContent,next:document.querySelector('.next-product-silhouette').src,
            mainActual:document.querySelector('.planet-earnings strong').textContent,actual:s.report('venus').deliveredRate};})()`);
    assert.equal(reward.event.profitGain,1.5);assert.ok(reward.announcement.includes('×1.5 EXTRA DISCOVERY PROFIT'));
    assert.ok(reward.announcement.includes('Same throughput estimate'));assert.ok(reward.currentLevel.includes('/ 25'));
    assert.equal(reward.actual,0);assert.equal(reward.mainActual,'$0/s');
    const announcement=await evaluate(`(()=>{const a=document.querySelector('#discovery').getBoundingClientRect(),p=document.querySelector('.planet-panel').getBoundingClientRect();return {bottom:a.bottom,dockTop:p.top};})()`);
    assert.ok(announcement.bottom<announcement.dockTop,'Discovery announcement must not obscure management controls');
    const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(output,'discovery.png'),Buffer.from(shot.data,'base64'));
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
    const late=await evaluate(`(async()=>{
        const {freshPlanet}=await import('/src/cosmic/simulation.js');const {planetById,departmentById}=await import('/src/cosmic/data.js');
        const scene=window.__clarityQA,s=scene.simulation;s.planets.glacia=freshPlanet(planetById.glacia,true);s.ensureShips('glacia');
        s.planets.glacia.departments.frost.value=departmentById.frost.catalog[13].unlockLevel;
        s.money=1.2345e60;s.recent=[{earned:2.3456e50,planets:{glacia:2.3456e50}}];scene.ui.selectPlanet('glacia');scene.ui.update();
        return {name:document.querySelector('.product-copy h3').textContent,cash:document.querySelector('#cash').textContent,income:document.querySelector('#income').textContent};
    })()`);
    await pause(500);
    for(const [width,height] of [[1920,1080],[1280,720],[1024,768]]) {
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await pause(150);
        const lateBounds=await evaluate(`(()=>{
            const a=document.querySelector('#discovery').getBoundingClientRect(),p=document.querySelector('.planet-panel');
            const fits=selector=>[...document.querySelectorAll(selector)].every(n=>n.scrollWidth<=n.clientWidth+1);
            const textFits=n=>{const r=document.createRange();r.selectNodeContents(n);return r.getBoundingClientRect().width<=n.getBoundingClientRect().width-8;};
            return {earningsFit:fits('.planet-earnings strong'),productFit:fits('.product-copy, .product-value'),cardsFit:fits('.upgrade-improvement')&&[...document.querySelectorAll('.upgrade-unit .buy-button')].every(textFits),
                announcementBottom:a.bottom,dockTop:p.getBoundingClientRect().top,dockHeight:p.clientHeight,contentHeight:p.scrollHeight};
        })()`);
        assert.ok(lateBounds.earningsFit,'Extreme earnings must remain inside the overview');
        assert.ok(lateBounds.productFit,'Product names and sell values must fit their column');
        assert.ok(lateBounds.cardsFit,'Currency text must fit; affordability badges may extend past a button edge');
        assert.ok(lateBounds.contentHeight<=lateBounds.dockHeight+2,'Long product details must fit the compact dock');
        assert.ok(lateBounds.announcementBottom<lateBounds.dockTop);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});await pause(150);
    const lateShot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(output,'long-product.png'),Buffer.from(lateShot.data,'base64'));
    assert.equal(late.name,'Chocolate-Dipped Ice Cream Bar');assert.ok(late.cash.includes('e60'));assert.ok(late.income.includes('e50'));
    const holdStart=await evaluate(`(()=>{const scene=window.__clarityQA,s=scene.simulation;s.planets.venus.departments.fruit.value=9;
        s.money=[9,10,11].reduce((n,lv)=>n+s.upgradeCost('venus','fruit','value',lv),0);scene.ui.selectPlanet('venus');scene.ui.update();
        const r=document.querySelector('[data-upgrade=value] button').getBoundingClientRect();return {cash:s.money,x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:holdStart.x,y:holdStart.y});
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:holdStart.x,y:holdStart.y,button:'left',clickCount:1});await pause(1300);
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:holdStart.x,y:holdStart.y,button:'left',clickCount:1});await pause(150);
    const held=await evaluate(`(()=>{const s=window.__clarityQA.simulation;return {level:s.planets.venus.departments.fruit.value,cash:s.money,name:document.querySelector('.product-copy h3').textContent,label:document.querySelector('.product-level').textContent,disabled:document.querySelector('[data-upgrade=value] button').disabled};})()`);
    assert.equal(held.level,12);assert.equal(held.cash,0);assert.equal(held.name,'Banana');assert.ok(held.label.includes('12 / 25'));assert.equal(held.disabled,true);
    const shippingStart=await evaluate(`(()=>{const scene=window.__clarityQA,s=scene.simulation,offer=s.packagingOffer('venus');s.money=offer.cost;scene.ui.update();const r=document.querySelector('[data-upgrade=packaging] button').getBoundingClientRect();return {cost:offer.cost,x:r.x+r.width/2,y:r.y+r.height/2,after:offer.after};})()`);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:shippingStart.x,y:shippingStart.y,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:shippingStart.x,y:shippingStart.y,button:'left',clickCount:1});await pause(150);
    const shipping=await evaluate(`(()=>{const s=window.__clarityQA.simulation;return {level:s.planets.venus.packaging,cash:s.money,rate:s.rate('venus','fruit'),capacity:s.transport('venus').capacity,ships:s.planets.venus.ships.length};})()`);
    assert.equal(shipping.level,1);assert.equal(shipping.cash,0);assert.equal(shipping.ships,shippingStart.after.ships);assert.equal(shipping.rate,shippingStart.after.rate);assert.equal(shipping.capacity,shippingStart.after.capacity);
    const maxed=await evaluate(`(()=>{const scene=window.__clarityQA,s=scene.simulation;s.money=1e60;while(s.buyPackaging('venus')){}scene.ui.processEvents(s.drainEvents());scene.ui.update();const b=document.querySelector('[data-upgrade=packaging] button');return {text:b.textContent,disabled:b.disabled,level:s.planets.venus.packaging};})()`);
    assert.deepEqual(maxed,{text:'MAXED',disabled:true,level:10});
    const maxShot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(output,'packaging-maxed.png'),Buffer.from(maxShot.data,'base64'));
    const boostChecks=[];
    for(const [width,height] of [[1920,1080],[1280,720]]) {
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
        const result=await evaluate(`(()=>{const scene=window.__clarityQA,s=scene.simulation;
            s.grantBoosts('browser-'+innerWidth,{market:1,overdrive:1});
            const dock=document.querySelector('.planet-panel').getBoundingClientRect();
            [...document.querySelectorAll('button')].find(b=>b.textContent==='Settings').click();
            [...document.querySelectorAll('button')].find(b=>b.textContent==='Boost inventory').click();
            const modal=document.querySelector('.modal-window'),r=modal.getBoundingClientRect(),body=document.querySelector('#modal-body');
            const before=s.boosts.inventory.market,rows=[...modal.querySelectorAll('.upgrade-unit')];
            rows[0].querySelector('button').click();rows[1].querySelector('select').value='venus';rows[1].querySelector('button').click();
            return {width:innerWidth,height:innerHeight,title:document.querySelector('#modal-title').textContent,rows:rows.length,
                modal:{x:r.x,y:r.y,right:r.right,bottom:r.bottom},marketBefore:before,marketAfter:s.boosts.inventory.market,
                target:s.boosts.active.find(b=>b.type==='overdrive').planetId,
                fits:[...rows].every(n=>n.scrollWidth<=n.clientWidth+1),
                dockUnchanged:document.querySelector('.planet-panel').getBoundingClientRect().height===dock.height};})()`);
        assert.equal(result.title,'Saved boosts');assert.equal(result.rows,4);assert.equal(result.marketBefore-result.marketAfter,1);
        assert.equal(result.target,'venus');assert.equal(result.fits,true);assert.equal(result.dockUnchanged,true);
        assert.ok(result.modal.x>=0&&result.modal.y>=0&&result.modal.right<=width&&result.modal.bottom<=height);
        const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(output,`boosts-${width}.png`),Buffer.from(shot.data,'base64'));
        boostChecks.push(result);await evaluate(`document.querySelector('#modal-close').click();true`);
    }
    await evaluate(`(async()=>{const {freshPlanet}=await import('/src/cosmic/simulation.js');const {planets}=await import('/src/cosmic/data.js');const s=window.__clarityQA.simulation;
        for(const p of planets)if(!s.planets[p.id].owned)s.planets[p.id]=freshPlanet(p,true);
        window.__cameraEconomy=JSON.stringify(s.capture());})()`);
    const cameraChecks=[];
    for(const [width,height] of [[1920,1080],[1280,720]])for(const selected of ['venus','glacia','oddity']) {
        const valid=await evaluate(`window.__clarityQA.nodes.has('${selected}')`);if(!valid)continue;
        await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
        await evaluate(`window.__clarityQA.ui.selectPlanet('${selected}');window.__clarityQA.fit();true`);await pause(300);
        for(const zoom of ['fit','min','close']) {
            if(zoom!=='fit')await evaluate(`(()=>{const s=window.__clarityQA,c=s.cameras.main,n=s.nodes.get('${selected}');s.target.zoom=${zoom==='min'?'s.baseZoom':'Math.min(s.maxZoom,1.6*s.scale.width/s.game.canvas.getBoundingClientRect().width)'};
                s.target.x=n.position.x;s.target.y=n.position.y-s.labelTopInset*s.scale.width/s.game.canvas.getBoundingClientRect().width/(2*s.target.zoom);
                c.setZoom(s.target.zoom);c.centerOn(s.target.x,s.target.y);})()`);
            await pause(150);
            const check=await evaluate(`(()=>{const s=window.__clarityQA,c=s.cameras.main,d=s.scale.width/s.game.canvas.getBoundingClientRect().width;
                const rect=n=>{const r=n.getBounds();return {x:(r.x-c.midPoint.x)*c.zoom/d+innerWidth/2,y:(r.y-c.midPoint.y)*c.zoom/d+(innerHeight-document.querySelector('.planet-panel').getBoundingClientRect().height)/2,width:r.width*c.zoom/d,height:r.height*c.zoom/d};};
                return {system:s.mapSystem,zoom:c.zoom/d,worlds:[...s.nodes.values()].filter(n=>n.config.id!=='earth'&&n.image.visible).map(n=>({id:n.config.id,system:n.config.system,size:n.image.displayWidth*c.zoom/d})),
                    selected:rect(s.nodes.get('${selected}').image),mapHeight:s.scale.height/d,
                    labels:[...s.nodes.values()].filter(n=>n.text.visible).map(n=>({id:n.config.id,...rect(n.text)})),unchanged:JSON.stringify(s.simulation.capture())===window.__cameraEconomy};})()`);
            assert.ok(check.unchanged,'Camera changes cannot mutate economy or progression');
            assert.equal(check.worlds.length,3);assert.ok(check.worlds.every(p=>p.system===check.system&&p.size>=50),`Current-system planets must remain readable: ${JSON.stringify(check)}`);
            if(zoom==='fit')assert.ok(check.selected.y>=110&&check.selected.y+check.selected.height<check.mapHeight,'Selected planet must fit above the dock and below the HUD');
            for(let i=0;i<check.labels.length;i++)for(let j=i+1;j<check.labels.length;j++) {
                const a=check.labels[i],b=check.labels[j];assert.ok(!(a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y),'Rendered labels must not overlap');
            }
            cameraChecks.push({width,height,selected,mode:zoom,...check});
            if(zoom==='fit') {const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(output,`system-${selected}-${width}.png`),Buffer.from(shot.data,'base64'));}
        }
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({output,layouts,reward,late,held,shipping,maxed,boostChecks,cameraChecks,errors},null,2));
} finally {ws.close();await fetch(`http://127.0.0.1:9223/json/close/${page.id}`);}
