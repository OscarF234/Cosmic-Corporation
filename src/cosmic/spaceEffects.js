// Lightweight presentation effects. All sprites/particles are bounded and reused.
// No economy or save data lives here.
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
    }
    get reduced() { return this.settings.intensity === 'reduced'; }
    get shipLimit() { return this.reduced ? 12 : this.settings.intensity === 'high' ? 40 : 24; }
    pulseDelivery(headquarters, impact) {
        if(this.reduced)return;
        // One expanding ring: simultaneous receipts reinforce it, never stack flashes.
        Object.assign(this.pulseState,{x:headquarters.x,y:headquarters.y,radius:headquarters.radius,
            impact:Math.max(impact,this.deliveryPulse?.impact??0),age:0});
        this.deliveryPulse=this.pulseState;
        this.burst(headquarters.x,headquarters.y,0x87ffdc,4+Math.round(impact*8),1+impact);
    }
    burst(x, y, color, count = 8, strength = 1) {
        if (this.reduced) return;
        const limit = this.settings.intensity === 'high' ? 96 : 48;
        for (let i=0; i<count && this.particles.length<limit; i++) {
            const particle = this.pool.pop() ?? {};
            const angle = i/count*Math.PI*2 + .3;
            const speed = (25 + i%3*12) * strength;
            Object.assign(particle, {x, y, vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
                age:0, life:.45 + i%3*.12, color, size: i%3===0 ? 3 : 2});
            this.particles.push(particle);
        }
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
            const breath=.8+.2*Math.sin(seconds*.7+r);
            g.lineStyle(9,color,.035*breath).strokeEllipse(x,y,r*2+12,r*2+12);
            g.lineStyle(1,color,.13*breath).strokeEllipse(x,y,r*2+9,r*2+9);
            const count=this.settings.intensity==='high'?4:2;
            for(let i=0;i<count;i++) {
                const angle=seconds*.08+i*Math.PI*2/count+r;
                const mx=x+Math.cos(angle)*(r+14),my=y+Math.sin(angle)*(r+14);
                const alpha=.12+.1*Math.sin(seconds*.8+i+r)**2;
                g.fillStyle(color,alpha).fillCircle(mx,my,1.4/zoom);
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
        const life=this.settings.intensity==='high'?.9:.65;
        for(let i=1;i<history.count;i++) {
            const a=history.at(i-1),b=history.at(i);
            const opacity=Math.max(0,1-(seconds-b.time)/life);
            if(!opacity) continue;
            g.lineStyle(7/zoom,0x7beedd,.035*opacity);
            g.beginPath().moveTo(a.x,a.y).lineTo(b.x,b.y).strokePath();
            g.lineStyle(2/zoom,0x7beedd,.36*opacity);
            g.beginPath().moveTo(a.x,a.y).lineTo(b.x,b.y).strokePath();
        }
        g.fillStyle(0x5ddbe5,.12).fillCircle(x,y,5/zoom);
        g.fillStyle(0xb6fff0,.7).fillCircle(x,y,1.6/zoom);
    }
    update(dt, zoom) {
        const g=this.sparks;
        g.clear();
        const pulse=this.deliveryPulse;
        if(pulse) {
            pulse.age+=dt;
            if(this.reduced||pulse.age>.85)this.deliveryPulse=null;
            else {
                const t=pulse.age/.85,alpha=(1-t)**2*(.25+pulse.impact*.25);
                const r=pulse.radius+8+(18+pulse.impact*15)*t/zoom;
                g.lineStyle(7/zoom,0x7bffdc,alpha*.12).strokeEllipse(pulse.x,pulse.y,r*2,r*2);
                g.lineStyle(2/zoom,0x9bffe6,alpha).strokeEllipse(pulse.x,pulse.y,r*2,r*2);
            }
        }
        for(let i=this.particles.length-1;i>=0;i--) {
            const p=this.particles[i];
            p.age+=dt;
            if(this.reduced || p.age>=p.life) {
                this.particles.splice(i,1);this.pool.push(p);continue;
            }
            p.x+=p.vx*dt;p.y+=p.vy*dt;
            const alpha=(1-p.age/p.life)**2;
            g.fillStyle(p.color,alpha*.12).fillCircle(p.x,p.y,p.size*2.5/zoom);
            g.fillStyle(p.color,alpha*.8).fillCircle(p.x,p.y,p.size/zoom);
        }
    }
    destroy() {
        this.atmospheres.destroy();this.trails.destroy();this.sparks.destroy();
        this.particles.length=0;this.pool.length=0;
    }
}
