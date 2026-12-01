import {productArt as existingArt,isProductArtPending as existingPending,productArtLabel as existingLabel} from './productArt.js';
export {preloadProductArt,hasNewArt,illustratedProducts} from './productArt.js';
const theme=p=>p.fallbackArt??(['alien','mineral'].find(id=>p.id?.startsWith(`${id}-`)));
const pending=p=>!!theme(p)&&existingPending(p);
export const isProductArtPending=p=>pending(p)?false:existingPending(p);
const icons={
    alien:'<path d="M24 40Q20 15 50 16Q80 15 76 40L64 70H36Z" fill="#98e7ad"/><ellipse cx="39" cy="39" rx="7" ry="11"/><ellipse cx="61" cy="39" rx="7" ry="11"/><path d="M40 57Q50 63 60 57"/>',
    mineral:'<path d="m50 10 27 30-10 42H33L23 40Z" fill="#b7a0ef"/><path d="m50 10-8 30 8 42 8-42Z" fill="#e0d5ff"/><path d="M23 40h54M33 82l9-42m25 42-9-42"/>',
    living:'<path d="M50 80V43m0 17Q15 57 19 31q35-2 31 29m0-12Q80 49 80 21 50 19 50 48" fill="#81d9b6"/><rect x="35" y="59" width="30" height="24" rx="7" fill="#608b99"/><circle cx="50" cy="71" r="5" fill="#d8f3b7"/>',
    celestial:'<circle cx="50" cy="49" r="30" fill="#4f5c94"/><path d="m50 15 9 23 24 9-24 9-9 25-9-25-24-9 24-9Z" fill="#f2d699"/><ellipse cx="50" cy="49" rx="43" ry="12" transform="rotate(-27 50 49)" fill="none" stroke="#d8bdff"/>'
};
export const productArt=p=>pending(p)?`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#172f45" stroke-width="3" stroke-linejoin="round">${icons[theme(p)]}</g></svg>`)}`:existingArt(p);
export const productArtLabel=p=>pending(p)?'CATALOG SYMBOL / CUSTOM ILLUSTRATION PENDING':existingLabel(p);
