import test from 'node:test';
import assert from 'node:assert/strict';
import { BusinessNetwork } from '../src/game/simulation/BusinessNetwork.js';
import { EmpireSimulation } from '../src/game/simulation/EmpireSimulation.js';
import { captureSave,restoreSave } from '../src/game/simulation/saveGame.js';
import { FactoryFeel } from '../src/game/rendering/FactoryFeel.js';
import { PlanetFactoryRenderer } from '../src/game/rendering/PlanetFactoryRenderer.js';
import { factoryReadout } from '../src/game/rendering/factoryReadout.js';
import { defaultFeelSettings,GameSounds } from '../src/game/ui/gameFeel.js';

test('manufacturing and dispatch never report cash; sold feedback equals the exact credited net',()=>{
    const s=new EmpireSimulation({seed:42,clockOrigin:1000}),start=s.money;
    s.update(1);let events=s.network.drainFeedback();
    assert.ok(events.some(e=>e.kind==='produced'&&e.quantity>0));assert.ok(events.some(e=>e.kind==='shipped'));
    assert.ok(events.every(e=>e.net===0));assert.equal(s.money,start);
    let credited=0;
    for(let second=0;second<50;second++){
        const before=s.money;s.update(1);events=s.network.drainFeedback();
        const net=events.filter(e=>e.kind==='sold').reduce((n,e)=>n+e.net,0);credited+=net;
        assert.ok(Math.abs(s.money-before-net)<1e-7);
        assert.equal(events.filter(e=>e.kind!=='sold').reduce((n,e)=>n+e.net,0),0);
    }
    assert.ok(credited>0);const r=factoryReadout(s,0);
    assert.ok(Math.abs(r.deliveredPerMinute-credited*60/s.network.recent.length)<1e-7);
    assert.ok(r.potential>0);assert.ok(r.inTransit>0);
    assert.ok(!Object.hasOwn(s.network.capture(),'feedback'),'Transient effects never enter a save');
    const copy=new EmpireSimulation();restoreSave(copy,captureSave(s));assert.deepEqual(copy.network.drainFeedback(),[]);
    assert.equal(factoryReadout(copy,0).deliveredPerMinute,r.deliveredPerMinute);
});

test('full storage stops manufacturing feedback and long offline runs do not leave an event backlog',()=>{
    const wallet={money:0,sales:0},line={factoryId:'aster-vale',department:'fruit',productId:'apple',rate:.5,capacity:2,value:5};
    const n=new BusinessNetwork(wallet,()=>[line]);n.routes[0].paused=true;n.advance(20);
    assert.equal(n.stats.produced,2);n.drainFeedback();n.advance(10000);
    assert.equal(n.stats.produced,2);assert.deepEqual(n.drainFeedback(),[]);assert.equal(wallet.money,0);
    for(let i=0;i<500;i++)n.emitFeedback('produced',{factoryId:'aster-vale',department:'fruit',productId:`p${i}`,quantity:1});
    assert.equal(n.drainFeedback().length,96);assert.equal(n.drainFeedback().length,0);
});

function sceneAdapter() {
    const tweens=[],objects=[];
    const object=(x=0,y=0,key)=>{const o={x,y,key,setDepth(){return this;},setOrigin(){return this;},setDisplaySize(w,h){this.width=w;this.height=h;return this;},setPosition(x,y){this.x=x;this.y=y;return this;},setText(s){this.text=s;return this;},setTint(){return this;},clearTint(){return this;},destroy(){this.dead=true;}};objects.push(o);return o;};
    const graphic=()=>{const g=object();for(const name of ['clear','fillStyle','fillRect','fillRoundedRect','fillCircle'])g[name]=()=>g;return g;};
    return {objects,tweens,textures:{get(){return{setFilter(){}};}},add:{image:object,text:object,graphics:graphic},
        tweensAPI:{add(config){const t={config,stop(){this.stopped=true;}};tweens.push(t);return t;}}};
}

test('Fresh Picks unlock anticipation is reusable, coalesced, non-blocking and silent on restored progress',()=>{
    const scene=sceneAdapter();scene.tweens=scene.tweensAPI;let reveals=[];
    const s=new EmpireSimulation({seed:42,clockOrigin:1000}),r=new PlanetFactoryRenderer(scene,{reveal:d=>reveals.push(d)});
    r.sync(s);assert.equal(reveals.length,0);s.money=1e6;
    for(let i=0;i<4;i++)s.buyUpgrade('product',0,0);
    r.sync(s);assert.equal(reveals.length,1);assert.equal(reveals[0].product.name,'Banana');
    assert.equal(reveals[0].previous.name,'Apple');assert.ok(reveals[0].product.price>reveals[0].previous.price);
    const anticipation=[...r.feel.tweens.keys()].find(t=>t.config.pop===.91);assert.ok(anticipation);assert.ok(anticipation.config.duration>=100);
    assert.ok(r.feel.particles.length<=24);
    const state=captureSave(s);r.update(s,1);assert.deepEqual(captureSave(s),state);r.sync(s);assert.equal(reveals.length,1);
    for(let i=0;i<100;i++)r.feel.pop(r.views[0]);assert.ok(r.feel.tweens.size<=3,'Held upgrades replace pending tweens instead of leaking them');
    r.views[0].motion.pop=.91;r.feel.clear();assert.equal(r.views[0].motion.pop,1,'Closing the view must not strand a compressed product');
    r.destroy();assert.ok(scene.objects.every(o=>o.dead));
    const loaded=new EmpireSimulation();restoreSave(loaded,state);const fresh=new PlanetFactoryRenderer(scene,{reveal:()=>assert.fail('Loading must not replay unlocks')});fresh.sync(loaded);fresh.destroy();
});

test('reduced effects preserve readouts without particles, product bounce or moving cargo signals',()=>{
    const scene=sceneAdapter();scene.tweens=scene.tweensAPI;const settings=defaultFeelSettings(true);
    assert.equal(settings.intensity,'reduced');const fx=new FactoryFeel(scene,{settings});
    const view={fixture:{x:0,y:0,width:180,height:112},index:0,motion:{pop:1,flash:0}};
    fx.pop(view,true);fx.burst(20,20,0x00ff00,true);fx.shipment(view,{x:10,y:40},1);
    assert.equal(fx.particles.length,0);assert.equal(fx.signals.length,0);assert.equal(fx.tweens.size,0);
    fx.settings.intensity='normal';for(let i=0;i<100;i++)fx.burst(20,20,0x00ff00,true);assert.equal(fx.particles.length,24);
    fx.update(scene.add.graphics(),1);assert.equal(fx.particles.length,0);assert.equal(fx.pool.length,24);fx.clear();
});

test('world receipts require a real sale and retain the product attribution',()=>{
    const scene=sceneAdapter(),s=new EmpireSimulation({seed:42,clockOrigin:1000}),r=new PlanetFactoryRenderer(scene);
    r.sync(s);s.update(1);r.receive(s.network.drainFeedback());assert.equal(r.feel.texts.length,0);
    s.update(40);const events=s.network.drainFeedback();assert.ok(events.some(e=>e.kind==='sold'));
    const before=captureSave(s);r.receive(events);assert.equal(r.feel.texts.length,1);
    const receipt=r.feel.texts[0].item.key; // The adapter records add.text's third argument.
    assert.match(receipt,/Apple sold/);assert.match(receipt,/\+\$/);
    assert.deepEqual(captureSave(s),before);r.destroy();
});

test('synthesized cues respect mute, volume, cooldowns and the voice budget',()=>{
    const settings=defaultFeelSettings(),audio=new GameSounds(settings),voices=[];
    const parameter={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
    audio.context={state:'running',currentTime:1,createOscillator(){const o={frequency:parameter,connect(){},disconnect(){},start(){},stop(){}};voices.push(o);return o;},createGain(){return{gain:parameter,connect(){},disconnect(){}};},destination:{}};
    audio.play('production');audio.play('production');assert.equal(voices.length,1);
    audio.play('unlock');audio.play('cash');assert.ok(voices.length<=6);
    settings.muted=true;const count=voices.length;audio.context.currentTime+=5;audio.play('upgrade');assert.equal(voices.length,count);
    settings.muted=false;settings.volume=0;audio.play('cash');assert.equal(voices.length,count);
});
