import { departments } from '../data/departments.js';
import { cartoonProductIcon } from './cartoonProducts.js';
export const headquartersAssets = ['produce', 'meat', 'bakery', 'shelf', 'cooler', 'oven'];
export function preloadHeadquartersArt(scene) {
    for (const id of headquartersAssets) scene.load.image(`hq-${id}`, `./assets/headquarters/${id}.png`);
    preloadProducts(scene);
}
function preloadProducts(scene, size = 64) {
    for (const department of departments) for (const product of department.catalog) {
        // Phaser's file loader decodes every data URI as base64; HTML <img>
        // also accepts the URI-encoded version used by the upgrade panels.
        const svg = decodeURIComponent(cartoonProductIcon(product).split(',')[1]);
        scene.load.svg(`hq-product-${product.id}`, `data:image/svg+xml;base64,${btoa(svg)}`, { width: size, height: size });
    }
}

export const planetAssets=['aster-vale','trading-station','aster-surface'];
export function preloadPlanetFactoryArt(scene) {
    // The larger in-machine products stay smooth through the normal zoom range.
    preloadProducts(scene,128);
    for(const id of planetAssets)scene.load.image(`av-${id}`,`./assets/aster-vale/${id}.png`);
}
