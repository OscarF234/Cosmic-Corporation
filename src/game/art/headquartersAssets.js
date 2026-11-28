import { departments } from '../data/departments.js';
import { cartoonProductIcon } from './cartoonProducts.js';
export const headquartersAssets = ['produce', 'meat', 'bakery', 'shelf', 'cooler', 'oven'];
export function preloadHeadquartersArt(scene) {
    for (const id of headquartersAssets) scene.load.image(`hq-${id}`, `./assets/headquarters/${id}.png`);
    for (const department of departments) for (const product of department.catalog) {
        // Phaser's file loader decodes every data URI as base64; HTML <img>
        // also accepts the URI-encoded version used by the upgrade panels.
        const svg = decodeURIComponent(cartoonProductIcon(product).split(',')[1]);
        scene.load.svg(`hq-product-${product.id}`, `data:image/svg+xml;base64,${btoa(svg)}`, { width: 64, height: 64 });
    }
}

export const planetAssets=['aster-vale','trading-station','hydroponic-line','factory-wall','aster-surface'];
export function preloadPlanetFactoryArt(scene) {
    preloadHeadquartersArt(scene);
    for(const id of planetAssets)scene.load.image(`av-${id}`,`./assets/aster-vale/${id}.png`);
}
