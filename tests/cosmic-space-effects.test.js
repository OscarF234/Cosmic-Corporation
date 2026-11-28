import test from 'node:test';
import assert from 'node:assert/strict';
import {SpaceEffects,TrailHistory} from '../src/cosmic/spaceEffects.js';

function sceneAdapter() {
    const objects=[];
    return {objects,add:{graphics(){
        const g={calls:0,destroy(){this.destroyed=true;}};
        for(const name of ['setDepth','clear','lineStyle','strokeEllipse','fillStyle','fillCircle','beginPath','moveTo','lineTo','strokePath'])g[name]=()=>{g.calls++;return g;};
        objects.push(g);return g;
    }}};
}

test('trail history reuses fixed points and discards stale/teleported paths',()=>{
    const trail=new TrailHistory(24), points=[...trail.points];
    for(let i=0;i<1000;i++)trail.add(i,0,i*.05);
    assert.equal(trail.count,24);assert.equal(trail.at(23).x,999);
    assert.deepEqual(trail.points,points);assert.ok(trail.points.every(p=>points.includes(p)));
    trail.add(1000,0,100);assert.equal(trail.count,1);
    trail.add(2000,0,100.05);assert.equal(trail.count,1);
    trail.add(2001,0,100.06);assert.equal(trail.count,1,'Samples are rate-limited');
});

test('particle bursts are capped, pooled, and quiet in Reduced mode',()=>{
    const scene=sceneAdapter(),settings={intensity:'normal'},fx=new SpaceEffects(scene,settings);
    for(let i=0;i<100;i++)fx.burst(0,0,0x80ffdf,14);
    assert.equal(fx.particles.length,48);
    const first=[...fx.particles];fx.update(1,1);assert.equal(fx.particles.length,0);assert.equal(fx.pool.length,48);
    fx.burst(0,0,0x80ffdf,48);assert.ok(fx.particles.every(p=>first.includes(p)));
    settings.intensity='high';fx.burst(0,0,0x80ffdf,100);assert.equal(fx.particles.length,96);
    settings.intensity='reduced';fx.update(.016,1);assert.equal(fx.particles.length,0);
    fx.burst(0,0,0x80ffdf,10);assert.equal(fx.particles.length,0);
    fx.destroy();assert.ok(scene.objects.every(g=>g.destroyed));
});

test('Reduced mode removes trails and atmosphere while retaining cargo sprites',()=>{
    const scene=sceneAdapter(),settings={intensity:'normal'},fx=new SpaceEffects(scene,settings);
    const ship={x:100,y:100,displayWidth:43,rotation:0,trail:new TrailHistory()};
    fx.drawShip(ship,1,1);fx.drawShip(ship,1.05,1);assert.equal(ship.trail.count,2);
    settings.intensity='reduced';const calls=fx.trails.calls;
    fx.drawShip(ship,1.1,1);assert.equal(ship.trail.count,0);assert.equal(fx.trails.calls,calls);
    assert.equal(fx.shipLimit,12);
});
