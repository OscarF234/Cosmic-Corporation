import test from 'node:test';
import assert from 'node:assert/strict';
import {performanceMode,renderDimensions,createSaveScheduler} from '../src/cosmic/performance.js';
import {CargoTrails} from '../src/cosmic/cargoTrails.js';
import {motionReduced} from '../src/cosmic/feelTuning.js';

test('render budgets bound full-screen pixel cost while retaining CSS dimensions',()=>{
    assert.equal(performanceMode({}).fps,30);
    assert.deepEqual(renderDimensions(1920,669,{}),{width:1920,height:669,density:1});
    for(const performance of ['saver','balanced','quality'])for(const [w,h] of [[390,440],[1920,1080],[7680,4320]]){
        const mode=performanceMode({performance}),r=renderDimensions(w,h,{performance});
        assert.ok(r.width*r.height<=mode.maxPixels);
        assert.ok(Math.abs(r.width/r.density-w)<1/r.density+1e-8);
        assert.ok(Math.abs(r.height/r.density-h)<1/r.density+1e-8);
        assert.ok(mode.fps>=20&&mode.fps<=60);
    }
    assert.equal(performanceMode({performance:'invalid'}),performanceMode({}));
});

test('rapid upgrades serialize the latest state once, without delaying lifecycle checkpoints',()=>{
    let value=0,timer,scheduled=0,writes=[];
    const saves=createSaveScheduler(()=>{writes.push(value);return true;},{setTimer(fn,delay){assert.equal(delay,2000);scheduled++;timer=fn;return scheduled;},clearTimer(){timer=null;}});
    for(let n=0;n<1000;n++){value=n;saves.request();}
    assert.equal(scheduled,1);assert.deepEqual(writes,[]);
    timer();assert.deepEqual(writes,[999]);
    value=1000;saves.request();value=1001;assert.equal(saves.flush(),true);
    assert.deepEqual(writes,[999,1001]);assert.equal(timer,null);
    saves.request();saves.cancel();assert.equal(timer,null);assert.deepEqual(writes,[999,1001]);
});

test('exhaust uses one shared texture and a bounded reusable sprite pool',()=>{
    const images=[];let created=0;
    const scene={textures:{exists:()=>created>0,createCanvas(){created++;return {context:{createLinearGradient:()=>({addColorStop(){}}),fillRect(){}},refresh(){}};}},add:{image(){
        const s={visible:true,destroy(){this.destroyed=true;},setVisible(v){this.visible=v;return this;}};
        for(const k of ['setDepth','setPosition','setRotation','setDisplaySize','setAlpha'])s[k]=()=>s;
        images.push(s);return s;
    }}};
    const trails=new CargoTrails(scene);new CargoTrails(scene);assert.equal(created,1);
    for(let frame=0;frame<100;frame++){
        trails.beginFrame();for(let i=0;i<900;i++)trails.segment(0,0,30,5,1,1);trails.endFrame();
        assert.equal(images.length,600);assert.equal(trails.used,600);
    }
    trails.beginFrame();trails.segment(0,0,30,0,1,1);trails.endFrame();assert.equal(images.filter(s=>s.visible).length,1);
    trails.clear();assert.equal(images.filter(s=>s.visible).length,0);
    trails.destroy();assert.ok(images.every(s=>s.destroyed));
});

test('system motion queries reuse a live MediaQueryList rather than creating one per particle',()=>{
    const original=globalThis.matchMedia,media={matches:false};let calls=0;
    globalThis.matchMedia=()=>{calls++;return media;};
    try {
        for(let i=0;i<10000;i++)assert.equal(motionReduced({intensity:'system'}),false);
        assert.equal(calls,1);media.matches=true;assert.equal(motionReduced({intensity:'system'}),true);
        assert.equal(motionReduced({intensity:'normal'}),false);assert.equal(calls,1);
    } finally {if(original===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=original;}
});
