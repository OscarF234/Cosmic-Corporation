import { shipDeck, shipDisplay, MAX_SHOP_STALLS } from '../data/spaceship.js';

// These are native-resolution exports of the image_gen PNGs. One texture pixel
// is exactly one world pixel, just like the ship and characters. No runtime scaling.
export const bakeryAssets = [
    { id: 'wall', width: 554, height: 128 },
    { id: 'wall-tail', width: 374, height: 128 },
    { id: 'counter', width: 120, height: 42 },
    { id: 'shelves', width: 78, height: 70 },
    { id: 'oven', width: 66, height: 82 },
    { id: 'props', width: 48, height: 34 },
];
export function preloadBakeryArt(scene) {
    for (const asset of bakeryAssets) scene.load.image(`bakery-${asset.id}`, `./assets/shops/golden-crust/${asset.id}.png`);
}

export class GoldenCrustArt {
    constructor(scene) { this.scene = scene; this.sprites = []; }
    sprite(id, x, y, depth) {
        const key = `bakery-${id}`;
        this.scene.textures.get(key).setFilter(1); // Phaser.ScaleModes.NEAREST
        const image = this.scene.add.image(Math.round(x), Math.round(y), key)
            .setOrigin(0).setDepth(depth);
        this.sprites.push(image); return image;
    }
    rebuild(simulation) {
        this.clear();
        const shop = simulation.stalls[2];
        if (simulation.selectedShip !== 0 || !shop) return;
        const room = shipDeck(2);
        this.sprite('wall', room.x, room.y, -9);
        this.sprite('wall-tail', room.x + 554, room.y, -9);
        // Back-wall furniture, selling fixtures, live stock and people occupy
        // separate layers. Customers always appear in front of the furniture.
        this.sprite('shelves', room.x + 190, room.y + 34, -8);
        this.sprite('shelves', room.x + 514, room.y + 36, -8);
        this.sprite('oven', room.x + room.width - 84, room.y + 34, -8);
        this.sprite('props', room.x + 82, room.y + 68, -8);
        for (let i = 0; i < MAX_SHOP_STALLS; i++) {
            const display = shipDisplay(2, i);
            const counter = this.sprite('counter', display.x, display.y + 6, 10);
            if (i >= shop.displaysBuilt) counter.setAlpha(0.3).setTint(0x8799a5);
        }
    }
    clear() { this.sprites.forEach(sprite => sprite.destroy()); this.sprites = []; }
    destroy() { this.clear(); }
}
