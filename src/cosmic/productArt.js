import { cartoonProductIcon } from "../game/art/cartoonProducts.js";

export const illustratedProducts = [ "apple", "banana", "croissant", "chicken-breast", "canvas-sneakers", "golden-apple", "celestial-cherry" ];

const approved = new Set(illustratedProducts);

// Retained illustrations are explicitly marked in the collection and panel.
export const hasNewArt = product => approved.has(product.id);

export const productArt = product => hasNewArt(product) ? `./assets/products-v1/${product.id}.png` : cartoonProductIcon(product);

export function preloadProductArt(scene) {
    for (const id of illustratedProducts) scene.load.image(`product-${id}`, `./assets/products-v1/${id}.png`);
}
