import {MATERIALS} from './craftingRecipes.js';
import {CRAFTING as C} from './craftingConfig.js';
export const inventoryAmount=(state,id)=>state[id]?.quantity??0;
export function addMaterial(state,id,quantity,value){
    if(!Object.hasOwn(MATERIALS,id)||!Number.isFinite(quantity)||quantity<=0||quantity>C.maximumInventory||!Number.isFinite(value)||value<0)return false;
    const lot=state[id]??{quantity:0,value:0},total=lot.quantity+quantity;
    if(total===lot.quantity||total>C.maximumInventory||lot.value+value>C.maximumValue)return false;
    state[id]={quantity:total,value:lot.value+value};return true;
}
function consolidated(needs){const totals={};for(const {id,quantity} of needs){if(!Object.hasOwn(MATERIALS,id)||!Number.isFinite(quantity)||quantity<=0)return null;totals[id]=(totals[id]??0)+quantity;}return Object.entries(totals).map(([id,quantity])=>({id,quantity}));}
export function canConsumeMaterials(state,needs){
    const entries=consolidated(needs);return entries!==null&&entries.every(({id,quantity})=>Object.hasOwn(MATERIALS,id)&&Number.isFinite(quantity)&&quantity>0&&quantity<=inventoryAmount(state,id)&&inventoryAmount(state,id)-quantity<inventoryAmount(state,id));
}
export function consumeMaterials(state,needs){
    if(!canConsumeMaterials(state,needs))return null;
    let bookValue=0;
    for(const {id,quantity} of consolidated(needs)){const lot=state[id],value=lot.value*(quantity/lot.quantity);bookValue+=value;
        if(lot.quantity-quantity<=1e-10)delete state[id];else state[id]={quantity:lot.quantity-quantity,value:Math.max(0,lot.value-value)};}
    return bookValue;
}
