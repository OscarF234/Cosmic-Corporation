# Ingredient demand rebalance

Ingredient requirements now scale with actual quantities, while the money curve, production, shipping, recipe output and crafting duration remain unchanged. Levels 1–500 remain money-only.

The tuning lives in `src/cosmic/ingredientBalance.js`:

- Planetary Product Level material fees: **3×**, on all planets.
- Research material fees: **2×**, including generated industry recipe research.
- Raw recipe inputs: **3×**, with a minimum of half the batch output for each raw ingredient.
- Crafted intermediate inputs: **2×**. Their smaller increase avoids multiplying raw demand excessively through deep chains.
- Recipe outputs remain eight items per batch. For example, Apple Juice now consumes **12 Apples**, and Verdara's first material tier consumes **9 Apples per level**. The following tier consumes **6 Apple Juice per level**.

Existing running jobs keep their paid ingredient, output and duration snapshots. Older jobs recover the original quantities from their refund lots or the retained pre-rebalance recipe. Waiting and newly queued jobs use current prices. Stocks and previously purchased research are retained.

## Throughput checks

Run `node scripts/ingredient-demand-balance.mjs`. Full results and assumptions are in `ingredient-demand-report.json`, compared with `ingredient-demand-baseline.json`.

These are controlled tests for **100 upgrades** in established corporations. Cash and existing research are supplied to isolate materials; **no ingredients are supplied**. The actual game handles production, shipping, crafting and deductions. The policy checks every 30 seconds and allocates 50% of production to ingredients where split production is available. Two stations and Quick-Cycle Tools are used in both comparisons. Initial source worlds receive actual export jobs, rather than relying on the obsolete assumption that owning a planet assigns ships.

| Planet / levels | Before | After |
| --- | ---: | ---: |
| Verdara 500–600 | 2m 22s | 6m 57s |
| Verdara 600–700 | 2m 18s | 7m 04s |
| Verdara 800–900 | 3m 27s | 10m 58s |
| Verdara 1250–1350 | 5m 59s | 16m 02s |
| Verdara 2300–2400 | 8m 39s | 28m 54s |
| Hearthwyn 600–700 | 2m 14s | 10m 47s |
| Hearthwyn 1050–1150 | 6m 26s | 18m 34s |
| Glacielle 2050–2150 | 10m 37s | 56m 33s |

All cases completed. The first pass made the deepest cross-planet case take 79m 31s; reducing the per-ingredient minimum to half a batch brought it to 56m 33s. Four stations and full ingredient allocation complete that same case in **30m 56s**, showing that manufacturing investment and production allocation now make a substantial difference.

Deep chains remain the slowest cases. These results are material-throughput bounds, not complete campaign timelines: money, research acquisition, human decisions and existing stockpiles change actual pacing. The scripted policy switches inputs frequently in later chains; human playtesting should assess longer stockpiling sessions and the late-game waiting cost before further increases. No additional automation or new requirements were introduced.
