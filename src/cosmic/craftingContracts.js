// A running job has already paid. Historical jobs without a snapshot recover
// the quantities from refund lots, or from the pre-rebalance recipe as fallback.
export function paidCraftRecipe(job,recipe){
    if(job.recipeSnapshot)return job.recipeSnapshot;
    const base=recipe.legacyIngredients??recipe.ingredients;
    return {output:recipe.output,ingredients:base.map((i,index)=>({...i,quantity:Array.isArray(job.refunds)
        ?job.refunds[index]?.quantity/job.batches:i.quantity}))};
}
