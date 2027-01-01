// Quantities apply to new purchases and unstarted jobs. Cash prices, outputs,
// discovery thresholds, production rates and paid crafting contracts are intact.
export const INGREDIENT_BALANCE=Object.freeze({
    rawRecipeMultiplier:3,
    minimumRawPerOutput:.5,
    craftedRecipeMultiplier:2,
    rawUpgradeMultiplier:3,
    craftedUpgradeMultiplier:3,
    researchMultiplier:2
});
export const craftIngredientQuantity=(item,output)=>Math.ceil(item.id.startsWith('product:')
    ?Math.max(item.quantity*INGREDIENT_BALANCE.rawRecipeMultiplier,output*INGREDIENT_BALANCE.minimumRawPerOutput)
    :item.quantity*INGREDIENT_BALANCE.craftedRecipeMultiplier);
export const upgradeIngredientQuantity=item=>Math.ceil(item.quantity*(item.id.startsWith('product:')
    ?INGREDIENT_BALANCE.rawUpgradeMultiplier:INGREDIENT_BALANCE.craftedUpgradeMultiplier));
export const researchIngredientQuantity=item=>Math.ceil(item.quantity*INGREDIENT_BALANCE.researchMultiplier);
