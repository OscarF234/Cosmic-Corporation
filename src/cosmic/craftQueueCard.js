import {MATERIALS,CRAFTING_RECIPE_BY_ID as RECIPES} from './craftingRecipes.js';
import {materialIcon} from './materialArt.js';
import {inventoryAmount} from './craftingInventory.js';
import {formatIdleTime} from './offlineEarnings.js';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const count=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});

export function createCraftQueueCard(simulation,job,{onCancel=()=>{}}={}){
    const workshop=simulation.workshop,recipe=RECIPES[job.recipe];
    const ingredients=job.recipeSnapshot?.ingredients??recipe.ingredients;
    const card=el('article','crafting-job crafting-recipe craft-queue-card'),heading=el('header','recipe-heading'),identity=el('div'),stock=el('small','recipe-stock'),status=el('span','craft-job-status');
    card.dataset.craftJob=job.id;card.dataset.recipe=job.recipe;
    identity.append(el('h3','',recipe.name),stock);heading.append(materialIcon(recipe.id),identity,status);
    const metrics=el('div','craft-job-metrics'),batches=el('strong','craft-job-batches'),items=el('strong','craft-job-items');
    for(const [label,value]of [['Batches left',batches],['Items left',items]]){const box=el('div');box.append(el('small','',label),value);metrics.append(box);}
    const ingredientHeading=el('div','recipe-ingredient-heading'),ingredientLabel=el('strong'),amountLabel=el('small'),list=el('ul','recipe-ingredients');
    ingredientHeading.append(ingredientLabel,amountLabel);
    const views=ingredients.map(i=>{
        const row=el('li','recipe-ingredient'),amount=el('strong');row.dataset.ingredient=i.id;
        row.append(materialIcon(i.id),el('span','',MATERIALS[i.id].name),amount);list.append(row);return {row,amount};
    });
    const progress=el('progress','craft-job-progress'),timing=el('div','recipe-timing'),next=el('strong','craft-job-next'),total=el('small','craft-job-total');
    progress.max=1;progress.setAttribute('aria-label',`${recipe.name} next batch progress`);timing.append(next,total);
    const cancel=el('button','craft-job-cancel');cancel.type='button';cancel.addEventListener('click',()=>onCancel(job.id));
    cancel.title='Cancel unfinished batches and return their ingredients. Finished items are kept. Stops automatic repeat for this recipe.';
    card.append(heading,metrics,ingredientHeading,list,progress,timing,cancel);
    function refresh(){
        const running=job.status==='running',output=job.recipeSnapshot?.output??recipe.output;
        card.dataset.status=job.status;
        stock.textContent=`${count(inventoryAmount(simulation.crafting.inventory,recipe.id))} stored · ${count(output)} per craft`;
        batches.textContent=count(job.batches);items.textContent=count(job.batches*output);
        // Running jobs paid for all their unfinished batches when they started.
        // Show those committed inputs, never a false shortage in Earth inventory.
        const needs=running?ingredients.map(i=>({...i,quantity:i.quantity*job.batches})):workshop.requirements(job.recipe,job.batches);
        ingredientLabel.textContent=running?'Ingredients left':'Ingredients';amountLabel.textContent=running?'Committed':'Have / Need';
        needs.forEach((i,index)=>{
            const view=views[index],missing=!running&&i.missing>0;
            view.row.classList.toggle('material-missing',missing);view.row.classList.toggle('material-ready',!missing);
            view.amount.textContent=running?count(i.quantity):`${count(i.held)} / ${count(i.quantity)}`;
            view.row.title=running?`${count(i.quantity)} ${MATERIALS[i.id].name} committed to unfinished batches`
                :missing?`${count(i.missing)} ${i.name} missing${i.reserved?` · ${count(i.reserved)} reserved for other uses`:''}`:`${i.name} ready`;
        });
        status.textContent=running?'Crafting':needs.some(i=>i.missing>0)?'Needs ingredients':'Waiting for station';
        const now=simulation.elapsed+simulation.fraction,seconds=running?job.secondsPerBatch:workshop.seconds(job.recipe);
        progress.hidden=!running;progress.value=running?Math.max(0,Math.min(1,(now-job.startedAt)/seconds)):0;
        progress.setAttribute('aria-valuetext',`${Math.round(progress.value*100)}% of next batch`);
        next.textContent=running?`Next ${count(output)} · ${formatIdleTime(Math.max(0,job.startedAt+seconds-now))}`:'Not started';
        total.textContent=`${formatIdleTime(running?Math.max(0,job.endsAt-now):seconds*job.batches)} ${running?'remaining':'craft time'}`;
        cancel.textContent=running?'Cancel active craft':'Cancel queued craft';
        cancel.setAttribute('aria-label',`Cancel ${running?'active':'queued'} craft: ${recipe.name}`);
    }
    refresh();return {element:card,refresh};
}
