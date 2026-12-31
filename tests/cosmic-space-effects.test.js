import test from 'node:test';
import assert from 'node:assert/strict';
import {SpaceEffects,TrailHistory} from '../src/cosmic/spaceEffects.js';

function sceneAdapter() {
    const objects=[];
    return {objects,textures:{exists:()=>false,createCanvas:()=>({context:{createLinearGradient:()=>({addColorStop(){}}),fillRect(){}},refresh(){}})},add:{image(){
        const sprite={destroy(){this.destroyed=true;}};
        for(const name of ['setDepth','setVisible','setPosition','setRotation','setDisplaySize','setAlpha'])sprite[name]=()=>sprite;
        objects.push(sprite);return sprite;
    },graphics(){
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
    settings.intensity='reduced';const used=fx.trails.used;
    fx.drawShip(ship,1.1,1);assert.equal(ship.trail.count,0);assert.equal(fx.trails.used,used);
    assert.equal(fx.shipLimit,12);
});

test('rapid deliveries coalesce Earth pulses instead of continuously restarting the ring',()=>{
    const fx=new SpaceEffects(sceneAdapter(),{intensity:'normal'}),hq={x:0,y:0,radius:86};
    fx.pulseDelivery(hq,.1);
    for(let i=0;i<7;i++) {fx.update(.1,1);fx.pulseDelivery(hq,.2);}
    assert.ok(fx.deliveryPulse.age>.69,'Original ring keeps expanding during rapid receipts');
    assert.equal(fx.lastPulse,0);
    fx.update(.06,1);assert.ok(fx.lastPulse>=.75);assert.equal(fx.pendingPulse,null);
    assert.ok(fx.particles.length<=48);
    fx.settings.particles='off';fx.update(.01,1);assert.equal(fx.particles.length,0);
});

test('unlock waves are bounded, follow moving planets and return to their pool',()=>{
    const fx=new SpaceEffects(sceneAdapter(),{intensity:'normal'});
    const node=i=>({config:{radius:40,accent:'#ffbf60'},position:{x:i*100,y:0},image:{visible:true}});
    for(let i=0;i<100;i++)fx.celebrate(node(i),'planet');
    assert.equal(fx.waves.length,3);assert.ok(fx.particles.length<=48);
    const moving=fx.waves[0].node;moving.position={x:999,y:800};
    fx.update(.1,1);assert.equal(fx.waves[0].node.position.x,999);
    fx.update(2,1);assert.equal(fx.waves.length,0);assert.equal(fx.wavePool.length,3);
    fx.celebrate(moving,'product');fx.clear();assert.equal(fx.waves.length,0);assert.equal(fx.particles.length,0);
});
