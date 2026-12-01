import {RAW_MATERIALS,MATERIALS} from './craftingRecipes.js';
import {productArt,isProductArtPending} from './productArt.js';
// Reuse existing approved illustrations as material icons; no new artwork.
const craftedIcons={
 'crafted:pressed-apple-juice':'apple-juice', 'crafted:strawberry-puree':'strawberry',
 'crafted:berry-compote-pilot':'blueberry', 'crafted:orchard-smoothie':'mango-smoothie',
 'crafted:tropical-juice':'orange-juice', 'crafted:fruit-preserve':'cherry',
 'crafted:mixed-fruit-juice':'fresh-fruit-punch', 'crafted:rainbow-smoothie':'celestial-smoothie',
 'crafted:glazed-fruit-mix':'peach'
};
export function materialArtwork(id){
 const raw=RAW_MATERIALS[id];if(raw){const product={...raw,id:raw.productId};return isProductArtPending(product)?null:productArt(product);}
 if(id==='crafted:corporate-fruit-crate')return './assets/world-v2/crate.png';
 return craftedIcons[id]?`./assets/products-v2/${craftedIcons[id]}.png`:null;
}
export function materialIcon(id,document=globalThis.document){
 const frame=document.createElement('span');frame.className='material-art';const src=materialArtwork(id),name=MATERIALS[id]?.name??'Material';
 frame.title=name;if(src){const image=document.createElement('img');image.src=src;image.alt=name;image.decoding='async';frame.append(image);}else{frame.textContent='\u25c7';frame.setAttribute('role','img');frame.setAttribute('aria-label',name);}
 return frame;
}
