import {ownWorld} from './helpers/cosmic-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {FEEL, UnlockTracker, UpgradeShakeMeter, particleLimit, feelPreferences, shakeCamera,motionReduced,strongerUnlock} from '../src/cosmic/feelTuning.js';
import {CosmicSimulation} from '../src/cosmic/simulation.js';
import {captureCosmicSave,restoreCosmicSave} from '../src/cosmic/save.js';

test('unlocks celebrate only new products, departments and planets, including after save restoration',()=>{
    const s=new CosmicSimulation(),before=captureCosmicSave(s,1000),tracker=new UnlockTracker(s);
    assert.equal(tracker.accept({kind:'product',department:'fruit',product:{id:'apple'}}),false);
    assert.equal(tracker.accept({kind:'planet',planetId:'venus'}),false);
    assert.equal(tracker.accept({kind:'department',planetId:'venus',department:'fruit'}),false);
    const department={kind:'department',planetId:'aurora',department:'bakery'};
    assert.equal(tracker.accept(department),true);assert.equal(tracker.accept(department),false);
    const fruit={kind:'product',department:'fruit',product:{id:'banana'}};
    assert.equal(tracker.accept(fruit),true);assert.equal(tracker.accept(fruit),false);
    const planet={kind:'planet',planetId:'mars'};
    assert.equal(tracker.accept(planet),true);assert.equal(tracker.accept(planet),false);
    assert.equal(tracker.accept({kind:'upgrade'}),true);
    assert.deepEqual(captureCosmicSave(s,1000),before,'Transient tracking never changes saves');
    s.remember('fruit','banana');ownWorld(s,'mars');ownWorld(s,'aurora');
    const loaded=new CosmicSimulation();restoreCosmicSave(loaded,captureCosmicSave(s,1000));
    const restored=new UnlockTracker(loaded);
    assert.equal(restored.accept(fruit),false);assert.equal(restored.accept(planet),false);assert.equal(restored.accept(department),false);
});

test('a batch of discoveries uses only the strongest unlock shake',()=>{
    for(const kinds of [['product','department','planet'],['planet','product','department'],['department','product','planet']]) {
        assert.equal(kinds.reduce(strongerUnlock,null),'planet');
    }
    assert.equal(['product','department','product'].reduce(strongerUnlock,null),'department');
    assert.equal(strongerUnlock('upgrade','planet'),'planet');
});

test('upgrade shakes require ten purchased levels, handle bulk/remainders and ignore other events',()=>{
    const meter=new UpgradeShakeMeter();
    for(let i=0;i<9;i++)assert.equal(meter.accept({kind:'upgrade',count:1}),false);
    assert.equal(meter.accept({kind:'product'}),false);
    assert.equal(meter.accept({kind:'upgrade',count:1}),true);
    assert.equal(meter.pending,0);
    assert.equal(meter.accept({kind:'upgrade',count:100}),true);
    assert.equal(meter.pending,0);
    assert.equal(meter.accept({kind:'upgrade',count:15}),true);
    assert.equal(meter.pending,5);
    assert.equal(meter.accept({kind:'upgrade',count:4}),false);
    assert.equal(meter.accept({kind:'upgrade',count:1}),true);
    for(const count of [0,-1,NaN,Infinity,1.5,undefined])assert.equal(meter.accept({kind:'upgrade',count}),false);
    meter.accept({kind:'upgrade',count:9});meter.reset();
    assert.equal(meter.accept({kind:'upgrade',count:1}),false);
});

test('old preferences are compatible; particles and shake can be independently disabled',()=>{
    assert.deepEqual(feelPreferences(),{particles:'normal',shake:true});
    assert.deepEqual(feelPreferences({},true),{particles:'normal',shake:false});
    assert.equal(feelPreferences({shake:false}).shake,false);
    assert.equal(particleLimit({intensity:'high',particles:'off'}),0);
    assert.equal(particleLimit({intensity:'normal',particles:'reduced'}),16);
    assert.equal(particleLimit({intensity:'reduced',particles:'high'}),0);
});

test('explicit Normal/High choices enable effects; Follow system respects reduced motion',()=>{
    const previous=globalThis.matchMedia;
    globalThis.matchMedia=()=>({matches:true});
    try {
        assert.equal(motionReduced({intensity:'system'}),true);
        assert.equal(motionReduced({intensity:'reduced'}),true);
        assert.equal(motionReduced({intensity:'normal'}),false);
        assert.equal(motionReduced({intensity:'high'}),false);
        assert.equal(particleLimit({intensity:'normal',particles:'normal'}),48);
    } finally {
        if(previous===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=previous;
    }
});

test('camera-only shakes have distinct importance, smooth falloff and an off switch',()=>{
    const calls=[],effect={isRunning:false,intensity:{set(x,y){this.x=x;this.y=y;}}};
    const camera={width:1600,height:1000,zoom:1,shakeEffect:effect,shake(...args){calls.push(args);}};
    const scene={cameras:{main:camera},scale:{width:1600},game:{canvas:{getBoundingClientRect:()=>({width:800})}}};
    shakeCamera(scene,{intensity:'normal',shake:false},'planet');assert.equal(calls.length,0);
    shakeCamera(scene,{intensity:'reduced',shake:true},'product');assert.equal(calls.length,0);
    shakeCamera(scene,{intensity:'normal',shake:true},'product');
    assert.equal(calls[0][0],240);calls[0][3](camera,.5);
    assert.equal(effect.intensity.x,calls[0][1].x*.25);
    camera.zoom=.5;calls[0][3](camera,.5);
    assert.equal(effect.intensity.x,calls[0][1].x,'A map refit keeps the same visible displacement at half zoom');
    camera.zoom=1;
    shakeCamera(scene,{intensity:'normal',shake:true},'department');
    assert.equal(calls[1][0],300);assert.ok(calls[1][1].x>calls[0][1].x);
    shakeCamera(scene,{intensity:'normal',shake:true},'planet');
    assert.equal(calls[2][0],420);assert.ok(calls[2][1].x>calls[1][1].x);
    camera.zoom=2;shakeCamera(scene,{intensity:'normal',shake:true},'planet');
    assert.equal(calls[3][1].x,calls[2][1].x/4,'Zoom must not amplify screen shake');
    effect.isRunning=true;
    shakeCamera(scene,{intensity:'normal',shake:true},'product');
    shakeCamera(scene,{intensity:'normal',shake:true},'department');
    assert.equal(calls.length,4,'A smaller unlock must not restart the ongoing planet shake');
    effect.isRunning=false;
    shakeCamera(scene,{intensity:'normal',shake:true},'product');
    effect.isRunning=true;
    shakeCamera(scene,{intensity:'normal',shake:true},'department');
    assert.equal(calls.length,6,'A new department can supersede a smaller product shake');
    assert.equal(calls.at(-1)[0],FEEL.department.shake);
    assert.ok(FEEL.planet.particles>FEEL.product.particles);
});
