const STEP_MS = 1000 / 60;
const MAX_STEPS_PER_TICK = 360;

// Frames and background timers share one clock, so elapsed time is counted once.
// Small steps preserve the same walking, queues, and restocking while catching up.
export class SimulationClock {
    constructor(simulation, now = () => performance.now()) {
        this.simulation = simulation;
        this.now = now;
        this.lastTime = now();
        this.pendingMs = 0;
    }

    advance() {
        const time = this.now();
        if (!Number.isFinite(time)) return false;
        this.pendingMs += Math.max(0, time - this.lastTime);
        this.lastTime = Math.max(time, this.lastTime);
        const catchingUp = this.pendingMs > 250;
        if (this.simulation.isEmpire) {
            // Numerical factories need no 60Hz pedestrian substeps. Catch up in
            // bounded chunks while keeping any remaining wall time queued.
            const seconds = Math.min(600, this.pendingMs / 1000);
            this.simulation.update(seconds); this.pendingMs -= seconds * 1000;
            return catchingUp;
        }
        const steps = Math.min(MAX_STEPS_PER_TICK, Math.floor((this.pendingMs + 0.000001) / STEP_MS));
        for (let step = 0; step < steps; step++) this.simulation.update(STEP_MS / 1000);
        // Keep excess time for the next tick instead of dropping it or blocking the UI.
        this.pendingMs = Math.max(0, this.pendingMs - steps * STEP_MS);
        return catchingUp;
    }
}
