import {planetById,departmentById} from './data.js';
import {productArt,isProductArtPending} from './productArt.js';
import {CRAFTING} from './craftingConfig.js';

export const PRODUCT_PAGE_SIZE=10;
const node=(tag,cls='',text='')=>{
    const element=document.createElement(tag);element.className=cls;element.textContent=text;return element;
};

// A small, bounded set of tiles; no modal, inventory copies or production math.
export function createProductShelf(host,simulation,{planetId,page,onPageChange=()=>{},onChange=()=>{},onUnavailable=()=>{}}={}){
    const planet=planetById[planetId],catalog=departmentById[planet.department].catalog,workshop=simulation.workshop;
    const rawId=product=>`product:${planet.department}:${product.id}`;
    const pages=Math.ceil(catalog.length/PRODUCT_PAGE_SIZE);
    const activeIndex=()=>Math.max(0,catalog.findIndex(p=>rawId(p)===workshop.primaryProduct(planetId).id));
    let currentPage=Number.isInteger(page)?Math.max(0,Math.min(pages-1,page)):Math.floor(activeIndex()/PRODUCT_PAGE_SIZE);
    let manualPage=Number.isInteger(page),signature='',entries=[],lastUnlocked=simulation.product(planetId,planet.department).id;
    const root=node('section','product-shelf'),row=node('div','product-shelf-row'),grid=node('div','product-shelf-grid');
    root.setAttribute('aria-label',`${planet.name} products`);
    const previous=node('button','product-page-arrow','\u2039'),next=node('button','product-page-arrow','\u203a');
    previous.type=next.type='button';previous.setAttribute('aria-label','Previous products');next.setAttribute('aria-label','Next products');
    row.append(previous,grid,next);
    root.append(row);host.append(root);
    function changePage(target){
        currentPage=Math.max(0,Math.min(pages-1,target));manualPage=true;onPageChange(currentPage);render();
    }
    previous.addEventListener('click',()=>changePage(currentPage-1));
    next.addEventListener('click',()=>changePage(currentPage+1));
    function render(){
        grid.replaceChildren();entries=[];
        for(const product of catalog.slice(currentPage*PRODUCT_PAGE_SIZE,(currentPage+1)*PRODUCT_PAGE_SIZE)){
            const tile=node('button','product-tile'),image=node('img'),badge=node('span','product-tile-badge'),lock=node('span','product-tile-lock');
            tile.type='button';tile.dataset.productChoice=product.id;
            if(!isProductArtPending(product))image.src=productArt(product);
            else image.hidden=true;
            image.alt='';image.decoding='async';image.draggable=false;
            lock.setAttribute('aria-hidden','true');tile.append(image,lock,badge);
            tile.addEventListener('click',()=>{
                if(!workshop.known(rawId(product)))return;
                if(!workshop.state.unlocked){onUnavailable(`Product selection unlocks at Verdara Level ${CRAFTING.unlockLevel}.`);return;}
                if(workshop.selectProduct(planetId,rawId(product))){manualPage=true;onPageChange(currentPage);refresh(true);onChange();}
            });
            grid.append(tile);entries.push({product,tile,badge,lock});
        }
        previous.disabled=currentPage===0;next.disabled=currentPage===pages-1;
        root.setAttribute('aria-label',`${planet.name} products ${currentPage*PRODUCT_PAGE_SIZE+1} to ${Math.min(catalog.length,(currentPage+1)*PRODUCT_PAGE_SIZE)} of ${catalog.length}`);
        root.dataset.page=String(currentPage+1);signature='';refresh(true);
    }
    function refresh(force=false){
        const primary=workshop.primaryProduct(planetId),level=simulation.planets[planetId].departments[planet.department].value;
        const newest=simulation.product(planetId,planet.department).id;
        if(newest!==lastUnlocked){lastUnlocked=newest;manualPage=false;onPageChange(undefined);}
        if(!manualPage&&Math.floor(activeIndex()/PRODUCT_PAGE_SIZE)!==currentPage){currentPage=Math.floor(activeIndex()/PRODUCT_PAGE_SIZE);render();return;}
        const currentSignature=JSON.stringify([primary.id,primary.share,level,workshop.state.unlocked,simulation.discoveries.length]);
        if(!force&&signature===currentSignature)return;signature=currentSignature;
        for(const {product,tile,badge,lock}of entries){
            const known=workshop.known(rawId(product)),selected=primary.id===rawId(product);
            tile.dataset.locked=String(!known);tile.dataset.selected=String(selected);tile.disabled=!known;
            tile.setAttribute('aria-pressed',String(selected));
            tile.setAttribute('aria-label',known?`${product.name}${selected?', producing':''}${workshop.state.unlocked?'':`. Product selection at Verdara Level ${CRAFTING.unlockLevel}`}`:`${product.name}. Locked until Level ${product.unlockLevel}`);
            tile.title=known?`${product.name}${selected?` / ${primary.share}% producing`:workshop.state.unlocked?' / Select to produce':` / Selection at Verdara Level ${CRAFTING.unlockLevel}`}`:`${product.name} / Level ${product.unlockLevel}`;
            lock.hidden=known;badge.textContent=known?(selected?'\u2713':''):`${product.unlockLevel}`;
        }
    }
    render();
    return {refresh,destroy:()=>root.remove()};
}
