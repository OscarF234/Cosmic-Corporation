import test from 'node:test';
import assert from 'node:assert/strict';
import {NumberMotion,UIFeel} from '../src/cosmic/uiFeel.js';

test('numeric feedback retargets the visible value and settles exactly, including purchases',()=>{
    const motion=new NumberMotion([100]);
    motion.retarget([200],0);motion.step(100,200);assert.equal(motion.current[0],187.5);
    motion.retarget([150],100);assert.equal(motion.start[0],187.5);
    motion.step(200,200);assert.ok(motion.current[0]>150&&motion.current[0]<187.5);
    assert.equal(motion.step(300,200),true);assert.equal(motion.current[0],150);
    assert.equal(motion.retarget([150],999),false,'Unchanged UI refresh must not restart a tween');
    motion.retarget([25],1000);motion.step(1001,0);assert.equal(motion.current[0],25);
});

test('repeat button effects replace animations rather than stacking, and reduced mode cancels them',()=>{
    const settings={intensity:'normal'},feel=new UIFeel(settings),animations=[];
    const node={animate(){const a={cancel(){this.cancelled=true;}};animations.push(a);return a;}};
    for(let i=0;i<100;i++)feel.animate(node,'press',[],{duration:150});
    assert.equal(feel.animations.size,1);assert.equal(feel.animations.get(node).size,1);
    assert.ok(animations.slice(0,-1).every(a=>a.cancelled));
    settings.intensity='reduced';feel.animate(node,'press',[],{});
    assert.equal(animations.at(-1).cancelled,true);assert.equal(feel.animations.size,0);
    feel.stopAnimations();
});
