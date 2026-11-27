import { HeadquartersScene } from './scenes/HeadquartersScene';
import { AUTO, Game, Scale } from 'phaser';

// Draw twice as many pixels per axis, then display at the container's CSS size.
// Phaser 4 uses canvas sizing/zoom rather than the old resolution config option.
const RENDER_SCALE = 2;

const config = {
    type: AUTO,
    parent: 'game-container',
    backgroundColor: '#dce5e5',
    pixelArt: false,
    antialias: true,
    roundPixels: false,
    input: { activePointers: 2 },
    scale: {
        mode: Scale.NONE,
        zoom: 1 / RENDER_SCALE
    },
    scene: [HeadquartersScene]
};

const StartGame = (parent) => {
    const container = document.getElementById(parent);
    const dimensions = () => ({
        width: Math.max(1, Math.round(container.clientWidth * RENDER_SCALE)),
        height: Math.max(1, Math.round(container.clientHeight * RENDER_SCALE))
    });
    const game = new Game({ ...config, parent, scale: { ...config.scale, ...dimensions() } });
    const observer = new ResizeObserver(() => {
        const { width, height } = dimensions();
        if (game.scale.width !== width || game.scale.height !== height) game.scale.resize(width, height);
    });
    game.events.once('ready', () => observer.observe(container));
    game.events.once('destroy', () => observer.disconnect());
    return game;
};

export default StartGame;
