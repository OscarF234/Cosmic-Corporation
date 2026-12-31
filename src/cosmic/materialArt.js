import {RAW_MATERIALS,MATERIALS} from './craftingRecipes.js';
import {productArt,isProductArtPending} from './productArt.js';
import {craftedIndustryIcons} from './craftedIndustryArt.js';
// Dedicated generated crafting illustrations; raw goods keep their product art.
const logisticsIcons=new Set(['crafted:hydroponic-nutrients', 'crafted:coolant-cell', 'crafted:thermal-panels', 'crafted:atmosphere-filter', 'crafted:cargo-frame', 'crafted:reinforced-alloy', 'crafted:navigation-circuit', 'crafted:refrigeration-unit', 'crafted:plasma-fuel', 'crafted:freighter-hull', 'crafted:curvature-core']);
const craftedIcons={
 'crafted:pressed-apple-juice':'pressed-apple-juice', 'crafted:strawberry-puree':'strawberry-puree',
 'crafted:berry-compote-pilot':'berry-compote-pilot', 'crafted:orchard-smoothie':'orchard-smoothie',
 'crafted:tropical-juice':'tropical-juice', 'crafted:fruit-preserve':'fruit-preserve',
 'crafted:mixed-fruit-juice':'mixed-fruit-juice', 'crafted:rainbow-smoothie':'rainbow-smoothie',
 'crafted:glazed-fruit-mix':'glazed-fruit-mix', 'crafted:corporate-fruit-crate':'corporate-fruit-crate'
};
export function materialArtwork(id){
 const raw=RAW_MATERIALS[id];if(raw){const product={...raw,id:raw.productId};return isProductArtPending(product)?null:productArt(product);}
 if(logisticsIcons.has(id))return './assets/crafted-logistics-v2/'+id.slice(8)+'.png';
 if(craftedIndustryIcons.includes(id))return './assets/crafted-industry-v2/'+id.slice(8)+'.png';
 return craftedIcons[id]?`./assets/crafted-v2/${craftedIcons[id]}.png`:null;
}
export function materialIcon(id,document=globalThis.document){
 const frame=document.createElement('span');frame.className='material-art';const src=materialArtwork(id),name=MATERIALS[id]?.name??'Material';
 frame.title=name;if(src){const image=document.createElement('img');image.src=src;image.alt=name;image.decoding='async';frame.append(image);}else{frame.textContent='\u25c7';frame.setAttribute('role','img');frame.setAttribute('aria-label',name);}
 return frame;
}
