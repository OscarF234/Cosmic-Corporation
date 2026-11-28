import {formatMoney} from '../game/ui/formatNumber.js';

export const deliveryImpact = value => Math.min(1,Math.log10(1+Math.max(0,value))/6);
const receiptCurrency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:2});
export const formatDelivery = value => value<1000?receiptCurrency.format(value):formatMoney(value);

// Receipts only: production/departure events can never enter an income popup.
// A short collection window coalesces bursts without dropping credited value.
export class DeliveryAccumulator {
    constructor() { this.clear(); }
    clear() {
        this.clock=0;this.lastFlush=-Infinity;this.openedAt=0;
        this.pendingValue=0;this.receivedValue=0;this.shownValue=0;
        this.count=0;this.sources=new Map();
    }
    add(events) {
        let received=0;
        for(const event of events) {
            if(event.kind!=='delivery'||!Number.isFinite(event.value)||event.value<=0)continue;
            if(!this.pendingValue)this.openedAt=this.clock;
            this.pendingValue+=event.value;this.receivedValue+=event.value;received+=event.value;
            this.count++;
            this.sources.set(event.planetId,(this.sources.get(event.planetId)??0)+event.value);
        }
        return received;
    }
    advance(dt) { this.clock+=Math.max(0,dt); }
    take() {
        if(!this.pendingValue||this.clock-this.openedAt<.1||this.clock-this.lastFlush<.8)return null;
        const receipt={value:this.pendingValue,count:this.count,sources:[...this.sources.keys()]};
        this.shownValue+=receipt.value;this.pendingValue=0;this.count=0;this.sources.clear();
        this.lastFlush=this.clock;
        return receipt;
    }
}

export class DeliveryFeedback {
    constructor(scene, settings, headquarters, planetNames) {
        this.scene=scene;this.settings=settings;this.headquarters=headquarters;this.planetNames=planetNames;
        this.receipts=new DeliveryAccumulator();
        this.lastShown=null;
        // Two reusable labels suffice at one aggregated popup per .8 seconds.
        this.labels=Array.from({length:2},()=>{
            const style={fontFamily:'Segoe UI, Arial, sans-serif',fontStyle:'bold',color:'#91ffda',
                stroke:'#081625',strokeThickness:5,resolution:2};
            const amount=scene.add.text(0,0,'',{...style,fontSize:'24px'});
            const source=scene.add.text(1,34,'',{...style,fontSize:'10px',color:'#b3dbd6',strokeThickness:3});
            const container=scene.add.container(0,0,[amount,source]).setDepth(30).setVisible(false);
            return {container,amount,source,active:false,motion:{pop:1,rise:0,alpha:1}};
        });
        this.balance=document.querySelector('.command-bar .balance');
        this.endPulse=()=>this.balance?.classList.remove('delivery-credit');
        this.balance?.addEventListener('animationend',this.endPulse);
    }
    receive(events) {
        const value=this.receipts.add(events);
        if(value>0) {
            // Reuse the existing UI's numeric interpolation immediately.
            this.scene.ui.update();
            this.scene.feel.pulseDelivery(this.headquarters,deliveryImpact(value));
        }
    }
    show(label, receipt) {
        const impact=deliveryImpact(receipt.value),reduced=this.settings.intensity==='reduced';
        label.active=true;
        label.amount.setText(`+${formatDelivery(receipt.value)}`);
        label.amount.setFontSize(this.scene.smallMap?18:24+Math.round(impact*6));
        const source=receipt.sources.length===1?(this.planetNames.get(receipt.sources[0])??'Cargo'):`${receipt.sources.length} worlds`;
        label.source.setText(`${source} → HQ · ${receipt.count>1?`${receipt.count} deliveries`:'delivered'}`);
        Object.assign(label.motion,{pop:reduced?1:.74, rise:0, alpha:1});
        label.container.setVisible(true);
        this.scene.tweens.killTweensOf(label.motion);
        if(!reduced) this.scene.tweens.add({targets:label.motion,pop:1,duration:320,ease:'Back.Out'});
        this.scene.tweens.add({targets:label.motion,rise:reduced?0:28+impact*14,duration:1550,ease:'Sine.Out'});
        this.scene.tweens.add({targets:label.motion,alpha:0,delay:1050,duration:500,ease:'Sine.In',onComplete:()=>{
            label.active=false;label.container.setVisible(false);
        }});
        this.lastShown=receipt;
        if(this.balance) {
            this.balance.dataset.lastDelivery=String(receipt.value);
            this.balance.style.setProperty('--delivery-strength',String(.35+impact*.65));
            this.balance.classList.remove('delivery-credit');
            if(!reduced) {
                void this.balance.offsetWidth;
                this.balance.classList.add('delivery-credit');
            }
        }
    }
    update(dt, camera, density) {
        this.receipts.advance(dt);
        const reduced=this.settings.intensity==='reduced';
        if(reduced)this.endPulse();
        const free=this.labels.find(label=>!label.active);
        const receipt=free?this.receipts.take():null;
        if(receipt)this.show(free,receipt);
        for(const [index,label] of this.labels.entries()) {
            if(!label.active)continue;
            const scale=density/camera.zoom;
            label.container.setScale(scale*(reduced?1:label.motion.pop)).setAlpha(label.motion.alpha);
            const width=Math.max(label.amount.width,label.source.width)*scale;
            const anchor=this.headquarters.x+this.headquarters.radius+18*scale;
            const x=Math.max(camera.worldView.left+12*scale,
                Math.min(anchor,camera.worldView.right-width-12*scale));
            // Keep lanes farther apart than the maximum rise + text height.
            const baseY=Math.max(camera.worldView.top+176*scale,
                Math.min(this.headquarters.y-10*scale,camera.worldView.bottom-64*scale));
            const y=baseY-(index*104+(reduced?0:label.motion.rise))*scale;
            label.container.setPosition(x,y);
        }
    }
    clear() {
        this.receipts.clear();this.lastShown=null;
        for(const label of this.labels) {
            this.scene.tweens.killTweensOf(label.motion);
            label.active=false;label.container.setVisible(false);
        }
        this.endPulse();
    }
    destroy() {
        this.clear();
        this.balance?.removeEventListener('animationend',this.endPulse);
        for(const label of this.labels)label.container.destroy();
    }
}
