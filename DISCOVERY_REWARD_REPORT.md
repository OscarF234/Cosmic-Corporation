# Discovery inflation rebalance

Current candidate, 30 November 2026. This supersedes the whole-number multiplicative reward revision. No UI layout, artwork, effects, camera or shipping mechanics changed.

## What caused the inflation

The previous list ×2, ×3, ×4 ... ×50 multiplied together into 50! (about 3.04e64) extra profit. Prices were raised to match. A linear list of individual rewards therefore produced factorial growth in both income and costs.

Extra discovery bonuses now add above a single ×1 baseline: Product 2 adds +1, Product 3 adds +2, and so on. The final extra multiplier is 1 + 1 + 2 + ... + 49 = ×1,226. This is a stacking rule, not a hard cap. Catalog profitBonus stores the contribution, discoveryProfitMultiplier the total, and profitMultiplier the true before/after ratio. Per-product overrides remain supported.

| Product | Added bonus | Total extra profit | Actual extra discovery jump |
|---|---:|---:|---:|
| 2 | +1 | ×2 | ×2.000 |
| 3 | +2 | ×4 | ×2.000 |
| 5 | +4 | ×11 | ×1.571 |
| 10 | +9 | ×46 | ×1.243 |
| 20 | +19 | ×191 | ×1.110 |
| 30 | +29 | ×436 | ×1.071 |
| 40 | +39 | ×781 | ×1.053 |
| 50 | +49 | ×1226 | ×1.042 |

Ordinary product-value growth and major level milestones remain separate multipliers applied once. Late additive rewards contribute a smaller percentage of the accumulated pool, while regular product discoveries still substantially improve sale value. Previews and announcements use the actual marginal ratio rather than presenting a contribution as a multiplier.

Product Level costs were rebudgeted and refined against actual shipping receipts. The last ordinary price anchor fell from 1.45e86 to 5.067e+25. Prices still rise geometrically between fixed anchors and never reset at discoveries. Expansion base cost fell from 1e16 to 1e14 to follow the smaller economy. Industry value scaling and all product/return gates are unchanged; Hearthwyn still requires Verdara level 300 and $15M. Packaging retains ten fixed investment milestones, with costs derived from the smaller revenue factors.

## Actual first-world pacing

Fresh start, no temporary boosts or prestige, real cargo cycles and spendable currency only after delivery. Targets are discovery intervals, not elapsed-time unlock timers. Balanced play buys levels and occasional packaging milestones.

| Product | Target interval | Simulated interval | Difference | Elapsed |
|---|---:|---:|---:|---:|
| 2 | 15s | 10s | −5s | 10s |
| 3 | 15s | 39s | +24s | 49s |
| 4 | 30s | 39s | +9s | 1m 28s |
| 5 | 30s | 40s | +10s | 2m 8s |
| 6 | 50s | 36s | −14s | 2m 44s |
| 7 | 50s | 50s | +0s | 3m 34s |
| 8 | 50s | 45s | −5s | 4m 19s |
| 9 | 50s | 40s | −10s | 4m 59s |
| 10 | 50s | 1m 3s | +13s | 6m 2s |
| 11 | 2m | 2m 33s | +33s | 8m 35s |
| 12 | 2m 20s | 4m 21s | +2m 1s | 12m 56s |
| 13 | 2m 40s | 4m 53s | +2m 13s | 17m 49s |
| 14 | 3m | 4m 40s | +1m 40s | 22m 29s |
| 15 | 3m 20s | 5m 12s | +1m 52s | 27m 41s |
| 16 | 3m 40s | 5m 4s | +1m 24s | 32m 45s |
| 17 | 4m | 5m 9s | +1m 9s | 37m 54s |
| 18 | 4m 20s | 5m 15s | +55s | 43m 9s |
| 19 | 4m 40s | 5m 29s | +49s | 48m 38s |
| 20 | 5m | 5m 4s | +4s | 53m 42s |
| 21 | 10m | 11m 22s | +1m 22s | 1h 5m 4s |
| 22 | 10m 21s | 16m 34s | +6m 13s | 1h 21m 38s |
| 23 | 10m 41s | 19m 30s | +8m 49s | 1h 41m 8s |
| 24 | 11m 2s | 20m 3s | +9m 1s | 2h 1m 11s |
| 25 | 11m 23s | 20m 34s | +9m 11s | 2h 21m 45s |
| 26 | 11m 43s | 19m 27s | +7m 44s | 2h 41m 12s |
| 27 | 12m 4s | 17m 27s | +5m 23s | 2h 58m 39s |
| 28 | 12m 25s | 17m 33s | +5m 8s | 3h 16m 12s |
| 29 | 12m 46s | 18m 27s | +5m 41s | 3h 34m 39s |
| 30 | 13m 6s | 18m 51s | +5m 45s | 3h 53m 30s |
| 31 | 13m 27s | 19m 17s | +5m 50s | 4h 12m 47s |
| 32 | 13m 48s | 20m 11s | +6m 23s | 4h 32m 58s |
| 33 | 14m 8s | 20m 48s | +6m 40s | 4h 53m 46s |
| 34 | 14m 29s | 19m 47s | +5m 18s | 5h 13m 33s |
| 35 | 14m 50s | 18m 17s | +3m 27s | 5h 31m 50s |
| 36 | 15m 10s | 22m 1s | +6m 51s | 5h 53m 51s |
| 37 | 15m 31s | 20m 33s | +5m 2s | 6h 14m 24s |
| 38 | 15m 52s | 21m 9s | +5m 17s | 6h 35m 33s |
| 39 | 16m 12s | 21m 23s | +5m 11s | 6h 56m 56s |
| 40 | 16m 33s | 19m 23s | +2m 50s | 7h 16m 19s |
| 41 | 16m 54s | 23m 52s | +6m 58s | 7h 40m 11s |
| 42 | 17m 14s | 20m 21s | +3m 7s | 8h 32s |
| 43 | 17m 35s | 20m 17s | +2m 42s | 8h 20m 49s |
| 44 | 17m 56s | 21m 21s | +3m 25s | 8h 42m 10s |
| 45 | 18m 17s | 21m 3s | +2m 46s | 9h 3m 13s |
| 46 | 18m 37s | 21m 3s | +2m 26s | 9h 24m 16s |
| 47 | 18m 58s | 21m 39s | +2m 41s | 9h 45m 55s |
| 48 | 19m 19s | 21m 42s | +2m 23s | 10h 7m 37s |
| 49 | 19m 39s | 19m 48s | +9s | 10h 27m 25s |
| 50 | 20m | 22m 17s | +2m 17s | 10h 49m 42s |

Balanced Product 10: 6m 2s. Products 21–50: median interval 20m 17s, range 11m 22s–23m 52s. Targets are not all met: Banana is faster than fifteen seconds, Product 3 takes thirty-nine seconds, and some late waits exceed twenty minutes. These are playtesting candidates rather than a claim of exact pacing.

| Strategy | Product 10 | Product 20 | Product 50 | Median purchase gap | Longest purchase gap |
|---|---:|---:|---:|---:|---:|
| levels | 7m 5s | 1h 36m 56s | not reached | 36s | 1m 39s |
| shipping | 6m 20s | 50m 7s | 9h 49m 16s | 7s | 3m 53s |
| balanced | 6m 2s | 53m 42s | 10h 49m 42s | 8s | 20s |
| casual | 17m 3s | 1h 27m | 11h 2m | 4s | 4m 51s |

The level-only policy leaves logistics underdeveloped and does not complete the collection within twenty-four hours. Packaging investment improves actual receipts. Balanced play and casual five-minute check-ins remain viable. Active policies buy at most fourteen individually priced levels per second; casual visits last twenty-four seconds. No theoretical production income is credited as currency.

## Expansion and older planets

The new twelve-hour campaign owns 7 production planets. At four hours it owns 3, compared with 15 in the previous inflated four-hour run. Shared corporation income can accelerate first-world discoveries. New-world catch-up bursts still occur; this revision does not validate all thirty worlds or repeated prestige runs.

| Planet unlocked | Actual elapsed |
|---|---:|
| Hearthwyn | 6m 35s |
| Silkora | 3h 14s |
| Emberfall | 4h 22m 17s |
| Stridion | 5h 41m 5s |
| Crispora | 7h 21m 43s |
| Siporia | 10h 27m 46s |

| Observation | Actual delivered income / second | Earlier worlds’ income share |
|---|---:|---:|
| 1h | $2.984T | 45.7% |
| 4h | $7.5717Qi | 79.0% |
| 8h | $283.47Sp | 90.6% |
| 11h 55m | $5.6806e29 | 95.2% |

Controlled comeback: two ships per established factory, three minutes settling and ten minutes of delivery receipts per observation. Exact upgrade costs are supplied to isolate the reward; this is not a fresh-start timeline. Existing cargo is not repriced by the purchases.

| Scenario | Verdara / second | Hearthwyn / second | Verdara / Hearthwyn |
|---|---:|---:|---:|
| Verdara Product 35 / Hearthwyn Product 29 | $26.465Qa | $41.629Qa | 0.64 |
| Verdara discovers Product 36 | $63.736Qa | $42.462Qa | 1.50 |
| Hearthwyn discovers Product 30 | $63.736Qa | $304.6Qa | 0.21 |

Independent major-level milestone comeback tests and return quests are preserved. An older world can lead again without remaining permanently optimal.

## Offline progress, saves and validation

A Product-20 factory earns $6.8579Qa over eight hours away, enough for 388 further levels at current prices. Reloading the checkpoint grants $0 again. Actual live/offline transportation, boost durations and lifetime/prestige discovery tracking are preserved.

No save reset: reached levels derive the new bonus from the catalog. Already-earned cash, manufactured stock, in-flight cargo, lifetime collections, permanent benefits and purchased logistics are retained. An inflation-era bank can therefore still buy unusually many cheaper upgrades; this change does not silently remove earned funds. Fresh-start timing does not apply immediately to such balances.

The production build passes. The full suite reports 373 passing tests and two failures in cosmic-map-scene.test.js: its scene harness does not supply cargoFlightPoint. Neither the map scene nor its harness was modified in this progression task. Progression checks cover additive stacking across all thirty catalogs, true marginal rewards, custom overrides, finite values, smooth costs, exact purchases, delivery comebacks, saves, prestige and offline/live equivalence.

Configuration: src/cosmic/economyConfig.js and src/cosmic/discoveryPacing.js. Catalog formula: src/cosmic/progression.js. Fixed anchor interval budgets were scaled by the new/previous cumulative reward ratio, then refined through actual balanced shipping simulations. No discovery timers were introduced. Simulations are balancing tools, not substitutes for playtesting.

Reproduce:

```powershell
node scripts/discovery-pacing.mjs 24 --out=DISCOVERY_ADDITIVE_RESULTS.json
node scripts/discovery-pacing.mjs 12 --profile=balanced --campaign --out=DISCOVERY_ADDITIVE_CAMPAIGN.json
node scripts/discovery-idle-return.mjs --out=DISCOVERY_ADDITIVE_IDLE_RETURN.json
node scripts/discovery-reward-report.mjs
npm.cmd test
npm.cmd run build-nolog
```
