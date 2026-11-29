const musicSource = `${import.meta.env?.BASE_URL ?? './'}assets/cosmic_corporation_calm_space_loop.ogg`;

export class BackgroundMusic {
    constructor(settings, createAudio = source => globalThis.Audio ? new Audio(source) : null) {
        this.settings = settings;
        this.unlocked = false;
        this.pending = false;
        this.destroyed = false;
        this.audio = createAudio(musicSource);
        if (this.audio) {
            this.audio.loop = true;
            this.audio.preload = 'metadata';
        }
        this.update();
    }

    // Browsers require a click or keypress before starting audible playback.
    unlock() {
        this.unlocked = true;
        this.update();
    }

    update() {
        const audio = this.audio;
        if (!audio || this.destroyed) return;
        const volume = Number.isFinite(this.settings.volume) ? this.settings.volume : .25;
        audio.volume = Math.max(0, Math.min(1, volume));
        audio.muted = this.settings.muted === true;
        if (audio.muted || audio.volume === 0) {
            audio.pause();
            return;
        }
        if (!this.unlocked || this.pending || !audio.paused) return;
        this.pending = true;
        try {
            Promise.resolve(audio.play()).then(
                () => { this.pending = false; },
                () => { this.pending = false; } // Retry on the next gesture if autoplay was blocked.
            );
        } catch {
            this.pending = false;
        }
    }

    destroy() {
        this.destroyed = true;
        if (!this.audio) return;
        this.audio.pause();
        this.audio.removeAttribute('src');
        this.audio.load();
        this.audio = null;
    }
}
