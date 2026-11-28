// A visual readout of real aggregate manufacturing. It never awards goods/cash.
export class ProductionMeter {
    constructor() { this.lastUnits=null;this.lastElapsed=0; }
    sample(units,elapsed,fraction,rate) {
        const completed=this.lastUnits===null?0:Math.max(0,Math.floor(units)-Math.floor(this.lastUnits));
        const live=this.lastUnits!==null&&elapsed-this.lastElapsed<=4;
        this.lastUnits=units;this.lastElapsed=elapsed;
        // The economy commits production on whole-second ticks. Anticipate the
        // next tick smoothly, but never indicate completion before it commits.
        return {progress:Math.min(.99,Math.max(0,units%1+Math.max(0,fraction)*rate)),
            completed:live?completed:0};
    }
}
