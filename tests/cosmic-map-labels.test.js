import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutPlanetLabels,overlaps} from '../src/cosmic/mapLabels.js';

test('labels avoid each other, planets, HUD and viewport edges across zoom levels',()=>{
    for(const zoom of [.5,.75,1,1.6,2.5]) {
        const items=[0,1,2,3].map((i)=>({id:String(i),x:500+(i-1)*60*zoom,y:300+i%2*20*zoom,
            radius:30*zoom,width:100,height:18,priority:100-i}));
        const labels=layoutPlanetLabels(items,{width:1280,height:440,topInset:128});
        assert.ok(labels.has('0'),'The selected planet gets first choice');
        const boxes=[...labels.values()];
        for(const box of boxes) {
            assert.ok(box.x>=8&&box.y>=128&&box.x+box.width<=1272&&box.y+box.height<=432);
            for(const item of items)assert.ok(!overlaps(box,{x:item.x-item.radius,y:item.y-item.radius,width:item.radius*2,height:item.radius*2},2));
        }
        for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)assert.ok(!overlaps(boxes[i],boxes[j]));
    }
});

test('crowded labels hide lower-priority entries instead of overlapping',()=>{
    const items=Array.from({length:20},(_,i)=>({id:String(i),x:120,y:110,radius:25,width:110,height:18,priority:100-i}));
    const labels=layoutPlanetLabels(items,{width:240,height:240});
    assert.ok(labels.has('0'));assert.ok(labels.size<items.length);
    assert.deepEqual([...layoutPlanetLabels(items,{width:240,height:240})],[...labels]);
});
