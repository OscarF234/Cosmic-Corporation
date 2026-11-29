import test from 'node:test';
import assert from 'node:assert/strict';
import {BackgroundMusic} from '../src/cosmic/backgroundMusic.js';

function fixture(settings = {volume: .25, muted: false}) {
    const audio = {
        paused: true, currentTime: 0, plays: 0, loads: 0,
        play() { this.plays++; this.paused = false; return Promise.resolve(); },
        pause() { this.paused = true; },
        removeAttribute(name) { delete this[name]; },
        load() { this.loads++; }
    };
    const music = new BackgroundMusic(settings, src => { audio.src = src; return audio; });
    return {audio, music, settings};
}

test('imported track loops and waits for a user gesture', async () => {
    const {audio, music} = fixture();
    assert.ok(audio.src.endsWith('/assets/cosmic_corporation_calm_space_loop.ogg'));
    assert.equal(audio.loop, true);
    assert.equal(audio.plays, 0);
    music.unlock();
    music.unlock();
    await Promise.resolve();
    music.unlock();
    assert.equal(audio.plays, 1);
    assert.equal(audio.volume, .25);
    music.destroy();
});

test('volume and mute apply live and resume without resetting the track', async () => {
    const {audio, music, settings} = fixture({volume: .5, muted: true});
    music.unlock();
    assert.equal(audio.plays, 0);
    settings.muted = false;
    music.update();
    await Promise.resolve();
    audio.currentTime = 42;
    settings.volume = .1;
    music.update();
    assert.equal(audio.volume, .1);
    assert.equal(audio.plays, 1);
    settings.muted = true;
    music.update();
    assert.equal(audio.paused, true);
    settings.muted = false;
    music.update();
    await Promise.resolve();
    assert.equal(audio.plays, 2);
    assert.equal(audio.currentTime, 42);
    settings.volume = 0;
    music.update();
    assert.equal(audio.paused, true);
    music.destroy();
});

test('blocked playback is handled and retried on another gesture', async () => {
    const {audio, music} = fixture();
    audio.play = () => { audio.plays++; return Promise.reject(new Error('Autoplay blocked')); };
    music.unlock();
    await Promise.resolve();
    assert.equal(music.pending, false);
    audio.play = () => { audio.plays++; audio.paused = false; return Promise.resolve(); };
    music.unlock();
    await Promise.resolve();
    assert.equal(audio.plays, 2);
    assert.equal(audio.paused, false);
    music.destroy();
});

test('destroy releases playback and prevents restarting', async () => {
    const {audio, music} = fixture();
    music.unlock();
    await Promise.resolve();
    music.destroy();
    music.unlock();
    assert.equal(audio.paused, true);
    assert.equal(audio.src, undefined);
    assert.equal(audio.loads, 1);
    assert.equal(audio.plays, 1);
    assert.doesNotThrow(() => music.destroy());
});

test('runs without browser audio in non-browser environments', () => {
    const music = new BackgroundMusic({volume: .25}, () => null);
    music.unlock();
    music.update();
    music.destroy();
});
