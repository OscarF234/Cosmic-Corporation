// Lightweight presentation effects. All sprites/particles are bounded and reused.
// No economy or save data lives here.
import {FEEL, motionReduced, particleLimit} from './feelTuning.js';
const PARTICLE_ORANGE = FEEL.colors.exhaust;
export class TrailHistory {
    constructor(capacity = 24) {
        this.capacity = capacity;
        this.points = Array.from({length: capacity}, () => ({x:0, y:0, time:0}));
        this.clear();
    }
    clear() { this.count = 0; this.head = 0; this.lastTime = -Infinity; }
    add(x, y, time) {
        if (time - this.lastTime < .04) return;
        if (this.count) {
            const last = this.at(this.count - 1);
            // No streak across the screen after a tab switch/camera/system change.
            if (time - this.lastTime > .3 || Math.hypot(last.x-x,last.y-y)>180) this.clear();
        }
        Object.assign(this.points[this.head], {x, y, time});
        this.head = (this.head + 1) % this.capacity;
        this.count = Math.min(this.capacity, this.count + 1);
        this.lastTime = time;
    }
    at(index) { return this.points[(this.head - this.count + index + this.capacity) % this.capacity]; }
}

export class SpaceEffects {
    constructor(scene, settings) {
        this.scene = scene;
        this.settings = settings;
        this.atmospheres = scene.add.graphics().setDepth(-1);
        this.trails = scene.add.graphics().setDepth(8);
        this.sparks = scene.add.graphics().setDepth(15);
        this.particles = [];
        this.pool = [];
        this.deliveryPulse = null;
        this.pulseState = {};
        this.clock=0;this.lastPulse=-Infinity;this.pendingPulse=null;
        this.waves=[];this.wavePool=[];
    }
    get reduced() { return motionReduced(this.settings); }
    get shipLimit() { return this.reduced ? 12 : this.settings.intensity === 'high' ? 40 : 24; }
    pulseDelivery(headquarters, impact) {
        if(this.reduced)return;
        if(this.clock-this.lastPulse<FEEL.delivery.pulseGap/1000) {
            this.pendingPulse={headquarters,impact:Math.max(impact,this.pendingPulse?.impact??0)};
            return;
        }
        this.lastPulse=this.clock;this.pendingPulse=null;
        // One expanding ring: simultaneous receipts reinforce it, never stack flashes.
        Object.assign(this.pulseState,{x:headquarters.x,y:headquarters.y,radius:headquarters.radius,
            impact:Math.max(impact,this.deliveryPulse?.impact??0),age:0});
        this.deliveryPulse=this.pulseState;
        this.burst(headquarters.x,headquarters.y,0x87ffdc,8+Math.round(impact*8),1+impact,headquarters.radius+8);
    }
    burst(x, y, color, count = 8, strength = 1, radius = 0, celebration = false) {
        const limit = particleLimit(this.settings);
        for (let i=0; i<count && this.particles.length<limit; i++) {
            const particle = this.pool.pop() ?? {};
            const angle = i/count*Math.PI*2 + .3;
            const speed = (35 + i%3*14) * strength;
            Object.assign(particle, {x:x+Math.cos(angle)*radius, y:y+Math.sin(angle)*radius,
                vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
                age:0, life:.75 + i%3*.12, color:celebration?color:PARTICLE_ORANGE, size: i%3===0 ? 4 : 2.8});
            this.particles.push(particle);
        }
    }
    celebrate(node, kind) {
        if(this.reduced)return;
        const config=FEEL[kind],color=parseInt(node.config.accent.slice(1),16);
        let wave=this.waves.find(w=>w.node===node);
        if(!wave) {
            if(this.waves.length>=3)this.wavePool.push(this.waves.shift());
            wave=this.wavePool.pop()??{};this.waves.push(wave);
        }
        Object.assign(wave,{node,age:0,life:config.ring/1000,kind,color});
        this.burst(node.position.x,node.position.y,color,config.particles,kind==='planet'?2:1.3,node.config.radius+6,true);
    }
    clear() {
        this.pool.push(...this.particles);this.particles.length=0;
        this.wavePool.push(...this.waves);this.waves.length=0;
        this.deliveryPulse=null;this.pendingPulse=null;this.lastPulse=-Infinity;
        this.atmospheres.clear();this.trails.clear();this.sparks.clear();
    }
    beginFrame(nodes, seconds, zoom) {
        this.trails.clear();
        const g=this.atmospheres;
        g.clear();
        if (this.reduced) return;
        for (const node of nodes.values()) {
            if (!node.image.visible || node.image.alpha < .9) continue;
            const {x,y}=node.position, r=node.config.radius;
            const color=parseInt((node.config.accent ?? '#7fe5da').slice(1),16);
            const boost=node.config.id==='earth'&&this.deliveryPulse
                ?(1-this.deliveryPulse.age/(FEEL.delivery.ring/1000))*(.8+this.deliveryPulse.impact*.4):0;
            const breath=.8+.2*Math.sin(seconds*.7+r);
            g.lineStyle((12+8*boost)/zoom,color,.075*breath+.12*boost).strokeEllipse(x,y,r*2+16,r*2+16);
            g.lineStyle(2/zoom,color,.28*breath+.2*boost).strokeEllipse(x,y,r*2+16,r*2+16);
            const budget=particleLimit(this.settings);
            const count=budget===0?0:budget>=96?5:budget<=16?1:3;
            for(let i=0;i<count;i++) {
                const angle=seconds*.16+i*Math.PI*2/count+r;
                const mx=x+Math.cos(angle)*(r+16),my=y+Math.sin(angle)*(r+16);
                const alpha=.35+.25*Math.sin(seconds*.8+i+r)**2;
                g.fillStyle(PARTICLE_ORANGE,alpha*.15).fillCircle(mx,my,6/zoom);
                g.fillStyle(PARTICLE_ORANGE,alpha).fillCircle(mx,my,2.8/zoom);
            }
        }
    }
    drawShip(ship, seconds, zoom) {
        if (this.reduced) { ship.trail?.clear(); return; }
        const size=ship.displayWidth/43;
        const x=ship.x-Math.cos(ship.rotation)*17*size;
        const y=ship.y-Math.sin(ship.rotation)*17*size;
        ship.trail.add(x,y,seconds);
        const g=this.trails, history=ship.trail;
        const life=this.settings.intensity==='high'?1.1:.95;
        for(let i=1;i<history.count;i++) {
            const a=history.at(i-1),b=history.at(i);
            const opacity=Math.max(0,1-(seconds-b.time)/life);
            if(!opacity) continue;
            g.lineStyle(14/zoom,0xff6517,.12*opacity);
            g.beginPath().moveTo(a.x,a.y).lineTo(b.x,b.y).strokePath();
            g.lineStyle(5/zoom,0xff8a24,.65*opacity);
            g.beginPath().moveTo(a.x,a.y).lineTo(b.x,b.y).strokePath();
            g.lineStyle(1.8/zoom,0xffc16b,.85*opacity);
            g.beginPath().moveTo(a.x,a.y).lineTo(b.x,b.y).strokePath();
        }
        // A short live exhaust stays readable even when a ship is accelerating.
        const length=(38+4*Math.sin(seconds*22))/zoom;
        const tailX=x-Math.cos(ship.rotation)*length,tailY=y-Math.sin(ship.rotation)*length;
        g.lineStyle(14/zoom,0xff6517,.25);
        g.beginPath().moveTo(x,y).lineTo(tailX,tailY).strokePath();
        g.lineStyle(5/zoom,0xff8a24,.9);
        g.beginPath().moveTo(x,y).lineTo(tailX,tailY).strokePath();
        g.fillStyle(0xff6517,.25).fillCircle(x,y,8/zoom);
        g.fillStyle(0xffc16b,1).fillCircle(x,y,3/zoom);
    }
    update(dt, zoom) {
        const g=this.sparks;
        g.clear();
        this.clock+=dt;
        if(this.reduced) {
            this.pendingPulse=null;this.deliveryPulse=null;
        } else if(this.pendingPulse&&this.clock-this.lastPulse>=FEEL.delivery.pulseGap/1000) {
            const {headquarters,impact}=this.pendingPulse;
            this.pulseDelivery(headquarters,impact);
        }
        const pulse=this.deliveryPulse;
        if(pulse) {
            pulse.age+=dt;
            const life=FEEL.delivery.ring/1000;
            if(pulse.age>life)this.deliveryPulse=null;
            else {
                const t=pulse.age/life,alpha=(1-t)*(.65+pulse.impact*.25);
                const r=pulse.radius+8+(30+pulse.impact*18)*t/zoom;
                g.lineStyle(16/zoom,0x7bffdc,alpha*.15).strokeEllipse(pulse.x,pulse.y,r*2,r*2);
                g.lineStyle(4/zoom,0x9bffe6,alpha).strokeEllipse(pulse.x,pulse.y,r*2,r*2);
            }
        }
        for(let i=this.waves.length-1;i>=0;i--) {
            const wave=this.waves[i];wave.age+=dt;
            if(this.reduced||wave.age>=wave.life) {
                this.waves.splice(i,1);this.wavePool.push(wave);continue;
            }
            if(!wave.node.image.visible)continue;
            const t=wave.age/wave.life,alpha=(1-t)**2;
            const {x,y}=wave.node.position,r=wave.node.config.radius+8+(wave.kind==='planet'?100:45)*t/zoom;
            g.lineStyle(14/zoom,wave.color,alpha*.15).strokeEllipse(x,y,r*2,r*2);
            g.lineStyle((wave.kind==='planet'?4:2)/zoom,wave.color,alpha*.8).strokeEllipse(x,y,r*2,r*2);
        }
        const limit=particleLimit(this.settings);
        for(let i=this.particles.length-1;i>=0;i--) {
            const p=this.particles[i];
            p.age+=dt;
            if(i>=limit || p.age>=p.life) {
                this.particles.splice(i,1);this.pool.push(p);continue;
            }
            p.x+=p.vx*dt;p.y+=p.vy*dt;
            const alpha=(1-p.age/p.life)**2;
            g.fillStyle(p.color,alpha*.12).fillCircle(p.x,p.y,p.size*2.5/zoom);
            g.fillStyle(p.color,alpha*.8).fillCircle(p.x,p.y,p.size/zoom);
        }
    }
    destroy() {
        this.clear();
        this.atmospheres.destroy();this.trails.destroy();this.sparks.destroy();
        this.particles.length=0;this.pool.length=0;
    }
}
