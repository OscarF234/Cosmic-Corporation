import {FEEL, motionReduced, particleLimit} from './feelTuning.js';
import {formatMoney} from '../game/ui/formatNumber.js';

// Retarget from the value currently on screen, never from an old economic value.
export class NumberMotion {
    constructor(values) { this.current=[...values];this.target=[...values];this.start=[...values];this.at=0; }
    retarget(values,now) {
        if(values.every((v,i)=>v===this.target[i]))return false;
        this.start=[...this.current];this.target=[...values];this.at=now;return true;
    }
    step(now,duration) {
        const t=duration?Math.min(1,Math.max(0,(now-this.at)/duration)):1,ease=1-(1-t)**3;
        this.current=this.target.map((v,i)=>t===1?v:this.start[i]+(v-this.start[i])*ease);
        return t===1;
    }
}

// One UI animation loop, replaceable tweens, and a small reusable DOM spark pool.
// Economy remains entirely in CosmicSimulation.
export class UIFeel {
    constructor(settings) {
        this.settings=settings;this.numbers=new WeakMap();this.activeNumbers=new Set();
        this.animations=new Map();this.lastUpgrade=new WeakMap();
        this.particles=[];this.pool=[];this.frame=0;this.layer=null;
        this.tick=this.tick.bind(this);
        this.media=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
        this.motionPreference=()=>this.preferencesChanged();
        this.media?.addEventListener?.('change',this.motionPreference);
    }
    animate(node,channel,frames,options) {
        if(!node)return null;
        const key=this.animations.get(node)??new Map();
        key.get(channel)?.cancel();key.delete(channel);
        if(motionReduced(this.settings)) {
            if(!key.size)this.animations.delete(node);
            return null;
        }
        const animation=node.animate?.(frames,options);
        if(!animation)return null;
        key.set(channel,animation);this.animations.set(node,key);
        animation.onfinish=()=>{
            if(key.get(channel)===animation)key.delete(channel);
            if(!key.size)this.animations.delete(node);
        };
        return animation;
    }
    number(node,values,format,duration=FEEL.upgrade.numbers) {
        let state=this.numbers.get(node);
        if(!state) {
            state={node,motion:new NumberMotion(values),format,duration};this.numbers.set(node,state);
            node.textContent=format(values);return;
        }
        state.format=format;state.duration=duration;
        if(!state.motion.retarget(values,performance.now()))return;
        if(motionReduced(this.settings)) {
            state.motion.step(performance.now(),0);node.textContent=format(values);return;
        }
        this.activeNumbers.add(state);this.schedule();
    }
    balance(node,value,format=formatMoney) {
        const previous=this.numbers.get(node)?.motion.target[0];
        this.number(node,[value],([v])=>format(v));
        node.setAttribute('aria-label',`Available cash ${format(value)}`);
        if(previous===undefined||previous===value)return;
        const earned=value>previous;
        this.animate(node,'balance',[
            {color:earned?'#a0ffe0':'#f5c184',transform:`scale(${earned?1.06:.98})`,textShadow:earned?'0 0 14px #7affce80':'none'},
            {color:'#ffe2a4',transform:'scale(1)',textShadow:'none'}
        ],{duration:earned?360:180,easing:'ease-out'});
    }
    upgrade(card,kind) {
        const now=performance.now();
        const color=FEEL.colors[kind]??FEEL.colors.value;
        const buy=card.querySelector('.buy-button, .research-buy');
        // Every successful purchase gets sparks; only repeat animations are throttled.
        this.burst(buy??card,color,6);
        if(now-(this.lastUpgrade.get(card)??-Infinity)<FEEL.upgrade.minGap)return;
        this.lastUpgrade.set(card,now);
        card.style.setProperty('--feedback-accent',color);
        this.animate(buy,'press',[
            {transform:'scale(.95)',filter:'brightness(1.3)'},{transform:'scale(1)',filter:'brightness(1)'}
        ],{duration:FEEL.upgrade.press,easing:'cubic-bezier(.2,.9,.3,1.3)'});
        this.animate(card,'highlight',[{borderColor:color,boxShadow:`inset 0 0 16px ${color}26`},{borderColor:'#29465a',boxShadow:'none'}],{duration:FEEL.upgrade.highlight});
        const stat=card.querySelector('.upgrade-improvement');
        this.animate(stat,'stat',[{color,filter:'brightness(1.4)'},{color:'#e6f7ee',filter:'brightness(1)'}],{duration:FEEL.upgrade.highlight});
    }
    product(notice,hero,progress,tab,color) {
        const images=[notice?.querySelector('img'),hero?.querySelector('img')];
        for(const image of images) {
            this.animate(image,'reveal',[
                {transform:'scale(.82)',filter:`drop-shadow(0 0 2px ${color})`,opacity:.6},
                {transform:'scale(.78)',offset:.16,opacity:.8},
                {transform:'scale(1.1)',filter:`drop-shadow(0 0 14px ${color}99)`,offset:.65,opacity:1},
                {transform:'scale(1)',filter:'drop-shadow(0 0 0 transparent)',opacity:1}
            ],{duration:FEEL.product.reveal,easing:'cubic-bezier(.2,.8,.25,1)'});
        }
        for(const node of [hero,progress,tab])this.animate(node,'discovery',[
            {filter:'brightness(1.35)',boxShadow:`0 0 18px ${color}55`},
            {filter:'brightness(1)',boxShadow:'none'}
        ],{duration:750,easing:'ease-out'});
        this.burst(images[0],color,14);
    }
    burst(node,color,count,edge) {
        const limit=Math.min(24,Math.ceil(particleLimit(this.settings)/2));
        if(!limit||!node?.getBoundingClientRect||!document.body)return;
        if(!this.layer) {
            this.layer=document.createElement('div');this.layer.className='feel-ui-particles';
            this.layer.setAttribute('aria-hidden','true');document.body.append(this.layer);
        }
        const rect=node.getBoundingClientRect(),now=performance.now();
        for(let i=0;i<Math.min(count,limit);i++) {
            // Recycle the oldest spark if held upgrades fill the pool.
            if(this.particles.length>=limit)this.pool.push(this.particles.shift());
            let particle=this.pool.pop();
            if(!particle) {
                const element=document.createElement('i');this.layer.append(element);particle={element};
            }
            const angle=i/count*Math.PI*2;
            Object.assign(particle,{x:rect.left+rect.width*(edge??.5)+Math.cos(angle)*(edge===undefined?rect.width*.35:4),
                y:rect.top+rect.height*.5+Math.sin(angle)*rect.height*.3,
                vx:Math.cos(angle)*(45+i%3*18),vy:Math.sin(angle)*(45+i%3*18)-18,at:now,life:450+i%3*100});
            particle.element.style.background=color;particle.element.style.boxShadow=`0 0 6px ${color}`;
            particle.element.hidden=false;this.particles.push(particle);
        }
        this.schedule();
    }
    schedule() { if(!this.frame)this.frame=requestAnimationFrame(this.tick); }
    tick(now) {
        this.frame=0;
        const reduced=motionReduced(this.settings),limit=Math.min(24,Math.ceil(particleLimit(this.settings)/2));
        if(reduced)this.stopAnimations();
        for(const state of this.activeNumbers) {
            const done=state.motion.step(now,reduced?0:state.duration);
            if(state.node.isConnected===false) {this.activeNumbers.delete(state);continue;}
            state.node.textContent=state.format(state.motion.current);
            if(done)this.activeNumbers.delete(state);
        }
        for(let i=this.particles.length-1;i>=0;i--) {
            const p=this.particles[i],t=(now-p.at)/p.life;
            if(t>=1||i>=limit) {
                p.element.hidden=true;this.particles.splice(i,1);this.pool.push(p);continue;
            }
            const seconds=(now-p.at)/1000;
            p.element.style.transform=`translate(${p.x+p.vx*seconds}px,${p.y+p.vy*seconds+20*seconds*seconds}px) scale(${1-t*.5})`;
            p.element.style.opacity=String((1-t)**2);
        }
        if(this.activeNumbers.size||this.particles.length)this.schedule();
    }
    stopAnimations() {
        for(const channels of this.animations.values())for(const animation of channels.values())animation.cancel();
        this.animations.clear();
    }
    preferencesChanged() {
        const app=globalThis.document?.getElementById?.('app');
        if(app)app.dataset.effects=motionReduced(this.settings)?'reduced':this.settings.intensity;
        if(motionReduced(this.settings))this.stopAnimations();
        this.schedule();
    }
    clear() {
        cancelAnimationFrame(this.frame);this.frame=0;this.stopAnimations();
        this.activeNumbers.clear();this.numbers=new WeakMap();this.lastUpgrade=new WeakMap();
        for(const particle of this.particles) {particle.element.hidden=true;this.pool.push(particle);}
        this.particles.length=0;
    }
    destroy() {
        this.media?.removeEventListener?.('change',this.motionPreference);
        this.clear();this.layer?.remove();this.pool.length=0;
    }
}
