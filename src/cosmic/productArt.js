import { cartoonProductIcon } from "../game/art/cartoonProducts.js";
import { semiFlatProductIds } from './productArtCatalog.js';

// Only this reviewed six-item pilot uses the new semi-flat style. Keep earlier
// PNGs and catalog illustrations intact until the direction is approved.
export const styleReferenceProducts = [
    { id: "apple", department: "fruit" },
    { id: "pineapple", department: "fruit" },
    { id: "croissant", department: "bakery" },
    { id: "beef-steak", department: "meat" },
    { id: "running-shoes", department: "footwear" },
    { id: "crystal-dragon-fruit", department: "fruit" }
];

const semiFlat = new Set(semiFlatProductIds);
const earlier = [ "apple", "banana", "croissant", "chicken-breast", "canvas-sneakers", "golden-apple", "celestial-cherry" ];
export const illustratedProducts = [...new Set([...semiFlat, ...earlier])];

const approved = new Set(illustratedProducts);

// Retained illustrations are explicitly marked in the collection and panel.
export const hasNewArt = product => approved.has(product.id);

// New catalog entries retain their pending flag until a reviewed PNG is registered.
export const isProductArtPending = product => product.artStatus === 'pending' && !hasNewArt(product);

export const productArt = product => semiFlat.has(product.id)
    ? `./assets/products-v2/${product.id}.png`
    : hasNewArt(product) ? `./assets/products-v1/${product.id}.png` : cartoonProductIcon(product);

export const productArtLabel = product => semiFlat.has(product.id)
    ? "SEMI-FLAT STYLE PILOT / V2"
    : hasNewArt(product) ? "EARLIER PNG / STYLE UPDATE PENDING" : "RETAINED ILLUSTRATION / STYLE UPDATE PENDING";

export function preloadProductArt(scene) {
    // The panel/collection load PNGs on demand. Avoid preloading 350 GPU textures.
    for (const {id} of styleReferenceProducts) scene.load.image(`product-${id}`, productArt({id}));
}
