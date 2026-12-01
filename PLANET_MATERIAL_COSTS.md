# Inventory shortcut and planet material costs

Inventory is now directly below Research in the existing HUD stack. It opens the
same saved corporate inventory, with individual and global autosell controls.
Before Verdara level 500 it shows the existing inventory unlock explanation.

All 30 production worlds now use cash plus materials for Product Levels
501-1000. Verdara retains its crafted-material bands. The other 29 worlds use
their own first five catalog products, all discovered before their level 500.
No cash-cost, production, transport, discovery or Packaging & Shipping formulas
were changed. Levels through 500 and above 1000 remain money-only.

The global inventory unlock is still Verdara level 500; another world's upgrade
quote explains this requirement if the player reaches its material band first.
Existing levels are preserved, with no retroactive costs or inventory changes.

## Local product bands for the other 29 planets

Product numbers below refer to the world's own unchanged catalog order.
Quantities are per purchased level; raw products must reach Earth and be reserved
instead of sold. The same inventory is used by all material spending.

| Purchased levels | Local materials per level |
| --- | --- |
| 501-600 | Product 1 x3 |
| 601-675 | Product 2 x3 |
| 676-750 | Product 3 x3 |
| 751-825 | Product 1 x2 + Product 4 x2 |
| 826-900 | Product 2 x2 + Product 5 x2 |
| 901-950 | Product 3 x2 + Product 4 x2 |
| 951-975 | Product 1 x2 + Product 5 x3 |
| 976-1000 | Product 1 x2 + Product 2 x2 + Product 5 x2 |

Configuration is in `src/cosmic/craftingConfig.js`; the shared
`planetMaterialCosts.js` resolver converts catalog positions to existing stable
IDs. Quotes, spending, upgrade icons, and current/upcoming requirements use the
same resolved data. The requirements inspector now follows the selected planet
and includes an owned-planet selector.

This extends the existing material slice rather than adding recipes to every
industry or claiming final whole-campaign balance. Existing Verdara timing
measurements in MATERIAL_CRAFTING_REPORT.md remain historical single-world data.

## Verification

Coverage includes all worlds' local ingredient reachability and unchanged cash
costs, multi-material purchases across band transitions, insufficient-ingredient
atomicity, the global inventory gate, and saved/offline local production reaching
Earth before spending. The Toy Galaxy collection regression now supplies its
new material costs instead of assuming unlimited cash alone completes it.

`scripts/cosmic-inventory-check.mjs` checks the real UI at 1920x1080 and 1280x800.
It verifies Inventory below Research, no quest overlap or management-bar overflow,
three local ingredient icons, the planet-aware inspector, and a held purchase
buying exactly two levels before materials run out. Actual cash and all three
ingredient deductions are checked. `INVENTORY_VERIFICATION.json` records the run.

The focused local-cost/offline/collection checks pass (5 tests), and the browser
run passed without console exceptions. The initial 26-test material suite passed
before concurrent crafting-research edits arrived. The last full run was 399/402:
two existing recipe/queue tests and the all-world test's Verdara recipe-access
assertion conflict with those new research gates. Those concurrent changes were
not reverted or edited as part of this task.
