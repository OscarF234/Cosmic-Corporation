// Presentation budgets only. Simulation uses wall-clock seconds at every setting.
export const PERFORMANCE_MODES = {
    saver: {name:'Power saver',fps:20,density:.75,maxPixels:1600000},
    balanced: {name:'Balanced',fps:30,density:1,maxPixels:3000000},
    quality: {name:'High quality',fps:60,density:2,maxPixels:6000000}
};
export const performanceMode = settings => PERFORMANCE_MODES[settings?.performance]??PERFORMANCE_MODES.balanced;
export function renderDimensions(width,height,settings) {
    const mode=performanceMode(settings),w=Math.max(2,width),h=Math.max(2,height);
    const density=Math.min(mode.density,Math.sqrt(mode.maxPixels/(w*h)));
    return {width:Math.max(2,Math.floor(w*density)),height:Math.max(2,Math.floor(h*density)),density};
}

// Purchases can arrive hundreds of times per second. Serialize the latest state
// once per burst, with a bounded delay; visibility/pagehide checkpoints flush it.
export function createSaveScheduler(write,{delay=2000,setTimer=setTimeout,clearTimer=clearTimeout}={}) {
    let timer=null;
    const cancel=()=>{if(timer!==null)clearTimer(timer);timer=null;};
    const flush=()=>{cancel();return write();};
    return {request(){if(timer===null)timer=setTimer(flush,delay);},flush,cancel};
}
