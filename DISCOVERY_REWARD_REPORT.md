# Growing discovery rewards and older-planet comebacks

Current candidate, 30 November 2026. This supersedes the fractional extra discovery rewards in the previous balance. No UI layout, art, effects, animations or camera changes are included.

Each new product has a larger whole-number **extra profit multiplier**, independently of ordinary product-value growth and major level milestones. The progression is linear: Product 2 grants ×2, Product 3 grants ×3, and so on through ×50. The starting product has no discovery bonus. There is no arbitrary multiplier cap; the current catalog contains fifty products.

| Discovered product | Extra profit gained |
|---|---:|
| 2 | ×2 |
| 5 | ×5 |
| 10 | ×10 |
| 20 | ×20 |
| 30 | ×30 |
| 40 | ×40 |
| 50 | ×50 |

Rewards stack multiplicatively once: the active product uses the product of all reached extra discovery factors. Per-product overrides still work. Existing previews, discovery notifications, sale values, deliveries and offline earnings read the same catalog factors. The lifetime collection records a product only once; prestige rediscovery restores its run bonus without another lifetime discovery.

Older planets benefit because their more advanced products earn larger individual discovery jumps and have accumulated more of those rewards. A newly established planet keeps its base industry advantage, and can lead again through its own discoveries. An older planet is not guaranteed to remain the best investment forever.

## Actual shipping comparison

This controlled established-factory scenario uses two ships on each planet, actual loading/outbound/return cycles, a three-minute settling period, and ten minutes of delivery receipts per observation. The fixture supplies exact upgrade costs to isolate the discovery effect; it is not presented as a fresh-start progression timeline. Existing cargo is not repriced by either purchase.

| Scenario | Verdara delivered / second | Hearthwyn delivered / second | Verdara / Hearthwyn |
|---|---:|---:|---:|
| Verdara Product 29 / Hearthwyn Product 28 | $2.8387e42 | $1.4063e43 | 0.20 |
| Verdara discovers Product 30 | $1.8330e44 | $1.4344e43 | 12.78 |
| Hearthwyn discovers Product 29 | $1.8330e44 | $9.2244e44 | 0.20 |

Verdara’s Product-30 discovery grants ×30 extra profit on top of regular value growth. It moves from trailing Hearthwyn to leading in actual receipts. Hearthwyn then retakes the lead with Product 29. Tests also retain separate older-planet major-milestone comeback cases.

## Price curve and pacing

Product Level prices retain the continuous exponential curve. Fixed price anchors were rebudgeted for the larger cumulative rewards so fifty growing multipliers do not collapse the progression into instant purchases. This changes configured amounts, not the continuity rule: discovering a product never resets or reprices the next level. The first two anchors and introductory prices remain unchanged. Packaging still has ten fixed investment milestones and applies its benefits once.

| Verdara product | Previous corporation elapsed | New corporation elapsed | New discovery gap | Isolated balanced elapsed |
|---|---:|---:|---:|---:|
| 2 | 10s | 10s | 10s | 10s |
| 3 | 49s | 49s | 39s | 49s |
| 10 | 6m 36s | 5m 54s | 1m 5s | 5m 54s |
| 20 | 48m 51s | 52m 25s | 3m 29s | 54m 41s |
| 30 | 2h 38m 58s | 1h 51m 14s | 8m 52s | 3h 51m 46s |
| 40 | 5h 24m 21s | 2h 57m 53s | 6m 24s | 7h 53m 1s |
| 50 | 9h 52m 43s | not reached | not reached | 13h 1m 8s |

The balanced 4h campaign has 15 owned production planets. Its measured later Verdara median discovery gap is 6m 24s. The exact 10–20 minute range is not met by every product; late waits and new-world catch-up bursts remain visible in the raw timelines. Expansion is faster because older industries now generate much stronger income; planet prices and prerequisites were not changed in this task. Previous and current campaign horizons differ, so their final planet counts are not directly comparable.

| Observation | Actual delivered income / second | Contribution from worlds before the newest |
|---|---:|---:|
| 1h 1s | $2.6587e29 | 70.4% |
| 3h 55m | $2.9325e80 | 100.0% |

Those shares include all earlier owned worlds, not just Verdara. They are recent delivery receipts and vary with milestones and ship arrival phases. The campaign uses actual starting funds, quotes, purchases and shipping, with no temporary boosts, free currency or prestige. This revision measures four hours of shared-corporation play plus a complete isolated first collection. It does not validate all thirty worlds or repeated prestige cycles.

## Saves, idle progress and verification

A balanced Product-20 factory earns $8.7348e31 during eight hours away and can afford 185 further levels. Reloading that checkpoint grants $0 extra. Offline progress uses the same goods and ship simulation.

No save reset or new save schema is needed. Existing levels, lifetime records, paid logistics and permanent benefits are retained. Their reached discovery bonuses are recalculated from progression data, while already manufactured inventory and in-transit shipments keep their saved value. Upgrade costs remain finite and nondecreasing through level 10,000 on all thirty worlds.

Validation for this candidate: all 374 tests pass and the production build passes. Coverage includes actual older-world delivery comebacks, increasing per-product rewards, single stacking, prestige rediscovery, saves, exact bulk/hold purchases, smooth prices, numeric limits and live/offline equivalence.

Configuration: `ECONOMY.discoveryProfit` in `src/cosmic/economyConfig.js`. The catalog applies `discoveryProfitFactor` in `src/cosmic/progression.js`; fixed smooth price anchors remain in `src/cosmic/discoveryPacing.js`.

Reproduce:

```powershell
node scripts/discovery-pacing.mjs 24 --profile=balanced --out=DISCOVERY_ROUND_REWARD_BALANCED.json
node scripts/discovery-pacing.mjs 4 --profile=balanced --campaign --out=DISCOVERY_ROUND_REWARD_CAMPAIGN.json
node scripts/discovery-idle-return.mjs --out=DISCOVERY_ROUND_REWARD_IDLE_RETURN.json
node scripts/discovery-reward-report.mjs
npm test
npm run build-nolog
```
