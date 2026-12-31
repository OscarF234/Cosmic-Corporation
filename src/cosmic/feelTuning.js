// Presentation tuning only. Durations are milliseconds, shake displacement is CSS pixels.
export const FEEL = {
    delivery: {pulseGap:750, ring:1300, collect:100, popupGap:800, popup:2100, fade:600, rise:32},
    upgrade: {press:160, highlight:360, numbers:220, minGap:90, shakeEvery:10, shake:220, displacement:5},
    product: {reveal:560, announcement:2800, ring:900, particles:18, shake:240, displacement:6},
    department: {shake:300, displacement:8},
    planet: {reveal:700, announcement:3400, ring:1600, particles:34, shake:420, displacement:12},
    particles: {reduced:16, normal:48, high:96},
    colors: {exhaust:0xff8a24, mint:0x9bffe6, value:'#8dffd4', speed:'#73dfff', transport:'#ffbf6c', engine:'#c6a1ff'}
};

let mediaFactory, reducedMotionMedia;
export function motionReduced(settings) {
    if(settings.intensity==='reduced')return true;
    if(settings.intensity==='normal'||settings.intensity==='high')return false;
    // MediaQueryList.matches stays live. Creating a new list for every star and
    // trail segment caused thousands of browser/media checks per second.
    if(mediaFactory!==globalThis.matchMedia){
        mediaFactory=globalThis.matchMedia;
        reducedMotionMedia=mediaFactory?.call(globalThis,'(prefers-reduced-motion: reduce)');
    }
    return reducedMotionMedia?.matches??false;
}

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
        this.departments=new Set(Object.entries(simulation.planets).flatMap(([planetId,planet])=>
            Object.entries(planet.departments??{}).filter(([,department])=>department.owned).map(([id])=>`${planetId}:${id}`)));
    }
    accept(event) {
        const set=event.kind==='product'?this.products:event.kind==='planet'?this.planets:event.kind==='department'?this.departments:null;
        if(!set)return true;
        const key=event.kind==='product'?`${event.department}:${event.product.id}`:
            event.kind==='department'?`${event.planetId}:${event.department}`:event.planetId;
        if(set.has(key))return false;
        set.add(key);return true;
    }
}

// Count purchased levels, so x10 counts as ten upgrades. Bulk purchases emit at
// most one upgrade shake and retain any remainder. Discoveries have their own shake.
export class UpgradeShakeMeter {
    constructor() { this.reset(); }
    reset() { this.pending=0; }
    accept(event) {
        if(event.kind!=='upgrade'||!Number.isSafeInteger(event.count)||event.count<=0)return false;
        this.pending+=event.count;
        if(this.pending<FEEL.upgrade.shakeEvery)return false;
        this.pending%=FEEL.upgrade.shakeEvery;
        return true;
    }
}

// Bulk discoveries produce one camera movement, with larger milestones winning.
export function strongerUnlock(current, kind) {
    const rank={upgrade:1,product:2,department:3,planet:4};
    return (rank[kind]??0)>(rank[current]??0)?kind:current;
}

export function shakeCamera(scene, settings, kind) {
    if(motionReduced(settings) || settings.shake === false)return false;
    const config=FEEL[kind],camera=scene.cameras.main;
    if(!config?.shake)return false;
    // A smaller discovery cannot interrupt a more important ongoing unlock.
    if(camera.shakeEffect.isRunning &&
        config.displacement <= (FEEL[camera.shakeEffect.unlockKind]?.displacement??Infinity))return false;
    camera.shakeEffect.unlockKind=kind;
    const density=scene.scale.width/Math.max(1,scene.game.canvas.getBoundingClientRect().width);
    // Phaser applies zoom to both shake offsets and the final camera matrix.
    const x=config.displacement*density/(camera.width*camera.zoom**2);
    const y=config.displacement*density/(camera.height*camera.zoom**2);
    camera.shake(config.shake,{x,y},true,(cam,progress)=>{
        const falloff=(1-progress)**2;
        // Unlocks can refit/zoom the map during the shake. Recompute against
        // the live zoom so that widening the map does not erase the movement.
        cam.shakeEffect.intensity.set(config.displacement*density/(cam.width*cam.zoom**2)*falloff,
            config.displacement*density/(cam.height*cam.zoom**2)*falloff);
    });
    return true;
}
