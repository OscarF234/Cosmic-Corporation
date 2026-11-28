import { cartoonProductIcon } from '../art/cartoonProducts.js';
import { machineThemes } from '../art/modularMachines.js';
import { departments } from '../data/departments.js';
import { formatMoney } from './formatNumber.js';

const preferenceKey='idle-empire-presentation';
export function defaultFeelSettings(reduced=false) {
    return {intensity:reduced?'reduced':'normal',volume:.25,muted:false};
}

// Short synthesized cues: deliberately simple prototypes, not recorded sound assets.
// One master gain, per-cue cooldowns and a global voice limit prevent sound spam.
export class GameSounds {
    constructor(settings) { this.settings=settings;this.last=new Map();this.active=0; }
    unlock() {
        const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;
        if(!Audio)return;
        try{this.context??=new Audio();if(this.context.state==='suspended')this.context.resume()?.catch(()=>{});}catch{/* Audio is optional. */}
    }
    play(kind) {
        const c=this.context;if(!c||c.state!=='running'||this.settings.muted||this.settings.volume<=0||this.active>=6)return;
        const now=c.currentTime,cooldown={production:1.4,cargo:1.1,cash:.5,upgrade:.12,unlock:.6,department:.6,milestone:.6}[kind]??.2;
        if(now-(this.last.get(kind)??-Infinity)<cooldown)return;this.last.set(kind,now);
        const notes={production:[440],cargo:[230,330],cash:[880,1175],upgrade:[660,880],unlock:[523,659,784,1047],department:[392,523,659,784],milestone:[523,784,1047]}[kind]??[660];
        const quiet=kind==='production'||kind==='cargo';
        for(let i=0;i<notes.length&&this.active<6;i++){
            const osc=c.createOscillator(),gain=c.createGain(),start=now+i*.065;
            osc.type='sine';osc.frequency.setValueAtTime(notes[i],start);
            gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(this.settings.volume*(quiet?.018:.08),start+.008);gain.gain.exponentialRampToValueAtTime(.0001,start+.12);
            osc.connect(gain);gain.connect(c.destination);this.active++;osc.onended=()=>{this.active--;osc.disconnect();gain.disconnect();};osc.start(start);osc.stop(start+.14);
        }
    }
    destroy() { this.context?.close()?.catch(()=>{}); }
}

export function createGameFeelUI() {
    const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
    const settings=defaultFeelSettings(reduced);
    try{const saved=JSON.parse(localStorage.getItem(preferenceKey));if(saved){if(['reduced','normal','high'].includes(saved.intensity))settings.intensity=saved.intensity;if(Number.isFinite(saved.volume))settings.volume=Math.max(0,Math.min(1,saved.volume));settings.muted=saved.muted===true;}}catch{}
    const sounds=new GameSounds(settings),app=document.getElementById('app');
    const controls=document.createElement('details');controls.className='feel-settings';
    controls.innerHTML='<summary aria-label="Sound and effects settings">FX / AUDIO</summary><label>Effects<select><option value="reduced">Reduced</option><option value="normal">Normal</option><option value="high">High</option></select></label><label>Volume<input type="range" min="0" max="1" step="0.05" aria-label="Sound volume"></label><button type="button">Mute</button><small>Synthesized sound prototypes</small>';
    const intensity=controls.querySelector('select'),volume=controls.querySelector('input'),mute=controls.querySelector('button');
    intensity.value=settings.intensity;volume.value=String(settings.volume);
    const save=()=>{app.dataset.effects=settings.intensity;mute.textContent=settings.muted?'Unmute':'Mute';mute.setAttribute('aria-pressed',String(settings.muted));try{localStorage.setItem(preferenceKey,JSON.stringify(settings));}catch{}};
    intensity.addEventListener('change',()=>{settings.intensity=intensity.value;save();});
    volume.addEventListener('input',()=>{settings.volume=Number(volume.value);save();});
    mute.addEventListener('click',()=>{settings.muted=!settings.muted;save();if(!settings.muted)sounds.play('upgrade');});save();
    const toast=document.createElement('div');toast.className='product-discovery';toast.hidden=true;toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');
    const picture=document.createElement('img'),copy=document.createElement('div'),caption=document.createElement('small'),name=document.createElement('strong'),benefit=document.createElement('span');picture.alt='';copy.append(caption,name,benefit);toast.append(picture,copy);app.append(controls,toast);
    let timer,toastAnimation,cashAnimation,lastCash=0,counterTween,shownMoney=null;
    const unlockAudio=()=>sounds.unlock();document.addEventListener('pointerdown',unlockAudio,{capture:true});document.addEventListener('keydown',unlockAudio,{capture:true});
    function reveal({index,product,previous,rate}) {
        const color=`#${machineThemes[index].neon.toString(16).padStart(6,'0')}`;
        toast.style.setProperty('--discovery-accent',color);picture.src=cartoonProductIcon(product);
        caption.textContent=`${departments[index].name} / PRODUCT DISCOVERED`;name.textContent=product.name;
        const multiplier=previous?product.price/previous.price:1;
        benefit.textContent=`${formatMoney(product.price)} / unit${multiplier>1?` / ${multiplier.toFixed(1)}x value`:''} / ${(rate*60).toFixed(1)} units/min`;
        toast.hidden=false;toastAnimation?.cancel();clearTimeout(timer);
        if(settings.intensity!=='reduced')toastAnimation=toast.animate?.([
            {opacity:0,transform:'translateY(5px) scale(.96)'},{opacity:.65,transform:'translateY(5px) scale(.94)',offset:.2},
            {opacity:1,transform:'translateY(-2px) scale(1.02)',offset:.65},{opacity:1,transform:'none'}
        ],{duration:550,easing:'cubic-bezier(.2,.8,.25,1)'});
        timer=setTimeout(()=>{
            if(settings.intensity==='reduced'||!toast.animate){toast.hidden=true;return;}
            toastAnimation=toast.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-4px)'}],{duration:200,easing:'ease-in'});
            toastAnimation.onfinish=()=>{toast.hidden=true;};
        },2200);sounds.play('unlock');
    }
    function cash(events) {
        const sold=events.filter(e=>e.kind==='sold'&&e.net>0);if(!sold.length)return;
        const now=performance.now();if(now-lastCash<450)return;lastCash=now;
        const counter=document.querySelector('.money-counter');cashAnimation?.cancel();
        cashAnimation=counter?.animate?.(settings.intensity==='reduced'?[
            {borderColor:'#8beec3'},{borderColor:'#586b8d'}
        ]:[{transform:'scale(1)',color:'#fff4bd'},{transform:'scale(1.06)',color:'#a5ffcc',offset:.3},{transform:'scale(1)',color:'#ffd98e'}],{duration:380,easing:'ease-out'});
        sounds.play('cash');
    }
    function money(label,value,tweens) {
        counterTween?.stop();
        label.setAttribute('aria-label',`Corporation balance ${formatMoney(value)}`);
        if(shownMoney===null||value<=shownMoney||settings.intensity==='reduced'){shownMoney=value;label.textContent=formatMoney(value);return;}
        const counter={value:shownMoney};counterTween=tweens.add({targets:counter,value,duration:200,ease:'Quad.Out',onUpdate:()=>{shownMoney=counter.value;label.textContent=formatMoney(shownMoney);},onComplete:()=>{shownMoney=value;label.textContent=formatMoney(value);}});
    }
    function purchase() {
        const button=document.activeElement;
        if(button?.tagName==='BUTTON'&&settings.intensity!=='reduced')button.animate?.([{filter:'brightness(1.45)'},{filter:'brightness(1)'}],{duration:260});
        sounds.play('upgrade');
    }
    return {settings,sounds,reveal,cash,money,purchase,destroy(){clearTimeout(timer);counterTween?.stop();toastAnimation?.cancel();cashAnimation?.cancel();controls.remove();toast.remove();document.removeEventListener('pointerdown',unlockAudio,{capture:true});document.removeEventListener('keydown',unlockAudio,{capture:true});sounds.destroy();}};
}
