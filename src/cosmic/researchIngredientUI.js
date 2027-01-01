import {MATERIALS} from './craftingRecipes.js';
import {materialIcon} from './materialArt.js';

export const researchIngredientName=(workshop,id)=>workshop.accessible(id)?MATERIALS[id].name:'???';

export function createResearchIngredientIcon(workshop,id){
    const element=materialIcon(id);element.dataset.researchIngredient=id;
    function refresh(){
        const name=researchIngredientName(workshop,id),unknown=name==='???';
        element.dataset.unknown=String(unknown);element.title=name;
        element.setAttribute('aria-label',name);
        // Keep the original transparent artwork and its silhouette; remove all
        // color/detail until the material is actually unlocked, even if empty.
        element.style.filter=unknown?'brightness(0) invert(.65)':'';
        for(const image of element.querySelectorAll('img'))image.alt=name;
        return name;
    }
    refresh();return {element,refresh};
}

export function maskResearchIngredientNames(text,workshop,ids){
    const names=[...new Set(ids)].filter(id=>MATERIALS[id]&&!workshop.accessible(id))
        .map(id=>MATERIALS[id].name).sort((a,b)=>b.length-a.length);
    for(const name of names)text=text.split(name).join('???');
    return text;
}
