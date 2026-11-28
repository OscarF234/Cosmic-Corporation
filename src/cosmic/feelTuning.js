// Presentation tuning only. Durations are milliseconds, shake displacement is CSS pixels.
export const FEEL = {
    delivery: {pulseGap:750, ring:1300, collect:100, popupGap:800, popup:2100, fade:600, rise:32},
    upgrade: {press:160, highlight:360, numbers:220, minGap:90},
    product: {reveal:560, announcement:2800, ring:900, particles:18, shake:150, displacement:2},
    planet: {reveal:700, announcement:3400, ring:1600, particles:34, shake:300, displacement:5},
    particles: {reduced:16, normal:48, high:96},
    colors: {exhaust:0xff8a24, mint:0x9bffe6, value:'#8dffd4', speed:'#73dfff', transport:'#ffbf6c', engine:'#c6a1ff'}
};

export const motionReduced = settings => settings.intensity === 'reduced' ||
    (!['normal','high'].includes(settings.intensity) &&
        (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false));

export function particleLimit(settings) {
    if(motionReduced(settings) || settings.particles === 'off')return 0;
    return FEEL.particles[settings.particles ?? settings.intensity] ?? FEEL.particles.normal;
}

// Kept separate from game saves; old presentation preferences remain valid.
export function feelPreferences(saved = {}, reduced = false) {
    return {
        particles:['off','reduced','normal','high'].includes(saved.particles)?saved.particles:'normal',
        shake:typeof saved.shake==='boolean'?saved.shake:!reduced
    };
}

// Seed from existing discoveries/ownership: restores and repeated events stay quiet.
export class UnlockTracker {
    constructor(simulation) { this.reset(simulation); }
    reset(simulation) {
        this.products=new Set(simulation.discoveries);
        this.planets=new Set(Object.entries(simulation.planets).filter(([,p])=>p.owned).map(([id])=>id));
    }
    accept(event) {
        const set=event.kind==='product'?this.products:event.kind==='planet'?this.planets:null;
        if(!set)return true;
        const key=event.kind==='product'?`${event.department}:${event.product.id}`:event.planetId;
        if(set.has(key))return false;
        set.add(key);return true;
    }
}

export function shakeCamera(scene, settings, kind) {
    if(motionReduced(settings) || settings.shake === false)return;
    const config=FEEL[kind],camera=scene.cameras.main;
    // A product cannot interrupt an already-running, more important planet reveal.
    if(camera.shakeEffect.isRunning && kind!=='planet')return;
    const density=scene.scale.width/Math.max(1,scene.game.canvas.getBoundingClientRect().width);
    // Phaser applies zoom to both shake offsets and the final camera matrix.
    const x=config.displacement*density/(camera.width*camera.zoom**2);
    const y=config.displacement*density/(camera.height*camera.zoom**2);
    camera.shake(config.shake,{x,y},true,(cam,progress)=>{
        const falloff=(1-progress)**2;
        cam.shakeEffect.intensity.set(x*falloff,y*falloff);
    });
}
