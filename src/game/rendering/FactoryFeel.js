import { machineThemes, machineDesigns, machineProductSlot, drawLightStrip } from '../art/modularMachines.js';

const clamp=value=>Math.max(0,Math.min(1,value));
const bell=(phase,start,end)=>phase>start&&phase<end?Math.sin((phase-start)/(end-start)*Math.PI):0;

// Reusable presentation only. Phaser tweens supply anticipation/easing; small
// pooled particles and cargo signals share a single Graphics layer.
export class FactoryFeel {
    constructor(scene,options={}) {
        this.scene=scene;this.settings=options.settings??{intensity:'normal'};
        this.sound=options.sound??(()=>{});this.reveal=options.reveal??(()=>{});
        this.particles=[];this.pool=[];this.signals=[];this.texts=[];this.tweens=new Map();this.lastBurst=new Map();
    }
    tween(config) {
        if(!this.scene.tweens?.add)return;
        let tween;tween=this.scene.tweens.add({...config,onComplete:()=>{this.tweens.delete(tween);config.onComplete?.();}});this.tweens.set(tween,config.targets);
    }
    pulse(view,major=false) {
        if(this.settings.intensity==='reduced')return;
        view.motion.flash=major?1:.5;
        this.tween({targets:view.motion,flash:0,duration:major?850:350,ease:'Sine.Out'});
    }
    pop(view,major=false) {
        if(this.settings.intensity==='reduced'||!this.scene.tweens?.add)return;
        for(const [tween,target]of this.tweens)if(target===view.motion){tween.stop();this.tweens.delete(tween);}view.motion.flash=major?1:.4;
        // Compress first, release, then settle. No pause or modal is involved.
        this.tween({targets:view.motion,pop:.91,duration:major?100:65,ease:'Quad.In',onComplete:()=>{
            this.tween({targets:view.motion,pop:major?1.16:1.055,duration:180,ease:'Back.Out',onComplete:()=>this.tween({targets:view.motion,pop:1,flash:0,duration:300,ease:'Sine.Out'})});
        }});
    }
    burst(x,y,color,major=false) {
        if(this.settings.intensity==='reduced')return;
        const max=this.settings.intensity==='high'?48:24,count=major?14:3;
        for(let i=0;i<count&&this.particles.length<max;i++){
            const p=this.pool.pop()??{},angle=(i/count)*Math.PI*2;
            Object.assign(p,{x,y,vx:Math.cos(angle)*(major?36:15),vy:Math.sin(angle)*(major?32:12)-12,age:0,life:major?.8:.4,color,size:major?3:2});this.particles.push(p);
        }
    }
    unlock(view,details) {
        this.pop(view,true);this.pulse(view,true);
        const slot=machineProductSlot(view.fixture,view.index);
        this.burst(slot.x+slot.width/2,slot.y+slot.height/2,machineThemes[view.index].neon,true);
        this.reveal(details);
    }
    float(view,text,color) {
        if(this.texts.length>=6)return;
        const item=this.scene.add.text(view.room.x+151,view.room.y+8,text,{fontFamily:'Arial, sans-serif',fontSize:'11px',fontStyle:'bold',color,resolution:2,backgroundColor:'#142737',padding:{x:4,y:2},wordWrap:{width:154,useAdvancedWrap:true}}).setDepth(30);
        this.texts.push({item,life:1.4});
        if(this.settings.intensity!=='reduced')this.tween({targets:item,y:item.y-17,alpha:0,duration:1400,ease:'Sine.Out'});
    }
    shipment(view,port,time) {
        if(this.settings.intensity==='reduced')return;
        if(time-(this.lastBurst.get('cargo')??-Infinity)<.8||this.signals.length>=4)return;
        this.lastBurst.set('cargo',time);
        this.signals.push({x:view.fixture.x+view.fixture.width,y:view.fixture.y+118,toX:port.x+90,toY:port.y+72,age:0,life:1.1,color:machineThemes[view.index].neon});this.sound('cargo');
    }
    production(g,view,phase,active,time) {
        const theme=machineThemes[view.index],f=view.fixture,w=machineDesigns[view.index].parts.find(p=>p.type==='window'),reduced=this.settings.intensity==='reduced';
        const slot=machineProductSlot(f,view.index),pulse=active&&!reduced?bell(phase,.65,.9):0;
        // Product remains unobscured: light stays on the chamber's edges.
        if(active) {
            const energy=reduced?.3:.35+bell(phase,0,.2)*.65;
            g.fillStyle(theme.neon,energy).fillRect(f.x+7,f.y+95,15,3);
            drawLightStrip(g,f.x+w.x+5,f.y+w.y+w.height-3,w.width-10,2,theme.secondary);
            if(!reduced&&phase>.15&&phase<.65){
                const scan=f.x+w.x+4+(w.width-8)*clamp((phase-.15)/.5);
                g.fillStyle(theme.neon,.12).fillRect(scan-4,f.y+w.y+3,8,w.height-6);
                g.fillStyle(theme.neon,.65).fillRect(scan,f.y+w.y+3,1,w.height-6);
            }
            if(!reduced&&phase>.82)g.fillStyle(theme.neon,.9).fillRect(f.x+158,f.y+97,14,3);
        }
        const glow=Math.max(pulse*.55,view.motion.flash);
        if(glow>0&&!reduced){
            g.fillStyle(theme.neon,glow*.12).fillRect(f.x+w.x-3,f.y+w.y-3,w.width+6,3);
            g.fillRect(f.x+w.x-3,f.y+w.y+w.height,w.width+6,3);
            g.fillStyle(0xeaffee,glow*.035).fillRect(slot.x,slot.y,slot.width,slot.height);
        }
        const scale=reduced?1:view.motion.pop,stretch=1+pulse*.025;
        view.sprite.setDisplaySize(slot.width*scale*stretch,slot.height*scale/stretch);
        view.sprite.setPosition?.(slot.x-slot.width*(scale*stretch-1)/2,slot.y-slot.height*(scale/stretch-1)/2);
        if(!reduced&&view.motion.flash>.4)view.sprite.setTint?.(0xf0fff4);else view.sprite.clearTint?.();
    }
    update(g,dt) {
        for(let i=this.particles.length-1;i>=0;i--){const p=this.particles[i];p.age+=dt;
            if(p.age>=p.life||this.settings.intensity==='reduced'){this.pool.push(p);this.particles.splice(i,1);continue;}
            p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=30*dt;g.fillStyle(p.color,1-p.age/p.life).fillRect(p.x,p.y,p.size,p.size);
        }
        for(let i=this.signals.length-1;i>=0;i--){const s=this.signals[i];s.age+=dt;const t=clamp(s.age/s.life);
            if(t>=1){this.signals.splice(i,1);continue;}
            const x=s.x+(s.toX-s.x)*Math.min(1,t*2),y=t<.5?s.y:s.y+(s.toY-s.y)*(t-.5)*2;
            g.fillStyle(s.color,.2).fillRect(x-5,y-3,12,7);g.fillStyle(s.color).fillRect(x-2,y-1,6,3);
        }
        for(let i=this.texts.length-1;i>=0;i--){const t=this.texts[i];t.life-=dt;if(t.life<=0){t.item.destroy();this.texts.splice(i,1);}}
    }
    clear() {
        for(const [tween,target]of this.tweens){tween.stop?.();if('pop' in target){target.pop=1;target.flash=0;}}
        this.tweens.clear();for(const t of this.texts)t.item.destroy();this.texts=[];this.pool.push(...this.particles);this.particles=[];this.signals=[];
    }
}
