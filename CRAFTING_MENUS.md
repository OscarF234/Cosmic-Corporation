# Craft and recipe research

Craft is a standalone menu with recipe search, ingredient counts, one quantity
field and one Craft button per recipe. Quantity counts crafts; the card shows the
output per craft, total output and total time before confirmation. The existing
eight-item recipes, input costs and crafting durations remain unchanged.

Research shortcuts, upgrade-material tables, planet/material dropdowns, quick
quantity buttons and repeat/selling controls are removed from Craft. Inventory
retains per-item selling controls without the global Autosell everything switch.
Existing saved selling preferences and automatic targets are preserved. Cancelling
an old automatic job also stops its repeat target, as before.

All 108 recipes now have research entries. Planet ownership and purchased research
determine recipe access; Product Level no longer automatically unlocks recipes.
Discovering/collecting ingredients still matters before crafting can begin. The
workshop itself still opens at Verdara level 500. Speed and station research retain
their existing progression requirements. Recipe `level` metadata remains a fixed
research-price reference and a historical migration aid, not an access condition.

Research entries reuse product art and ingredient data. Existing research IDs and
payments remain intact. The newly registered recipes have stable IDs, cash costs
and prerequisite research derived from their crafted inputs.

Old saves without `crafting.recipeUnlockVersion` retain the automatic recipes
they had already unlocked. The migration records this knowledge in `legacyRecipes`
once, then applies research-only rules to future progression. Inventories, paid
jobs, durations, input refunds and output snapshots retain their original values.
Current saves do not gain recipes merely by advancing Product Level or reloading.
