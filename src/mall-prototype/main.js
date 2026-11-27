import { AUTO, Game, Scale } from 'phaser';
import { MallPrototypeScene } from './MallPrototypeScene.js';

// Match the live game's crisp rendering; this entry never imports its UI or saves.
const container = document.getElementById('mall');
const dimensions = () => ({ width: Math.max(1, container.clientWidth * 2), height: Math.max(1, container.clientHeight * 2) });
const game = new Game({
    type: AUTO,
    parent: container,
    backgroundColor: '#263c51',
    antialias: true,
    roundPixels: false,
    scale: { mode: Scale.NONE, zoom: 0.5, ...dimensions() },
    scene: [MallPrototypeScene],
});
const observer = new ResizeObserver(() => {
    const size = dimensions();
    if (game.scale.width !== size.width || game.scale.height !== size.height) game.scale.resize(size.width, size.height);
});
game.events.once('ready', () => observer.observe(container));
game.events.once('destroy', () => observer.disconnect());
