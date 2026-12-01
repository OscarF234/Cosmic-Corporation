import {RESOURCES} from './manufacturingRecipes.js';
import {MANUFACTURING as M} from './manufacturingConfig.js';

export const amount=(inventory,id)=>inventory[id]?.quantity??0;
export const validQuantity=n=>Number.isFinite(n)&&n>0&&n<=M.maxInventory;
export function addInventory(inventory,id,quantity,value) {
    if(!Object.hasOwn(RESOURCES,id)||!validQuantity(quantity)||!Number.isFinite(value)||value<0
        ||amount(inventory,id)+quantity>M.maxInventory||(inventory[id]?.value??0)+value>M.maximumValue)return false;
    const lot=inventory[id]??{quantity:0,value:0};
    if(lot.quantity+quantity===lot.quantity)return false;
    inventory[id]={quantity:lot.quantity+quantity,value:lot.value+value};return true;
}
export function canTakeInventory(inventory,id,quantity){
    if(!Object.hasOwn(RESOURCES,id)||!Object.hasOwn(inventory,id)||!validQuantity(quantity))return false;
    const lot=inventory[id];return quantity<=lot.quantity&&lot.quantity-quantity<lot.quantity;
}
export function takeInventory(inventory,id,quantity) {
    if(!canTakeInventory(inventory,id,quantity))return null;
    const lot=inventory[id];
    const value=lot.value*(quantity/lot.quantity);
    const remaining=lot.quantity-quantity;
    if(remaining<=1e-10)delete inventory[id];
    else inventory[id]={quantity:remaining,value:Math.max(0,lot.value-value)};
    return {quantity,value};
}
export function stockPolicy(config,held,incoming) {
    const policy=config??{mode:'sell',target:0};
    const stored=policy.mode==='store'?incoming:policy.mode==='excess'?Math.min(incoming,Math.max(0,policy.target-held)):0;
    return {stored,sold:incoming-stored};
}
