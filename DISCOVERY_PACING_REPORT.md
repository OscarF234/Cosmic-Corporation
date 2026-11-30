# Continuous exponential upgrade costs

> Current discovery rewards and measured older-planet comebacks are in [DISCOVERY_REWARD_REPORT.md](DISCOVERY_REWARD_REPORT.md). The flat reward and timing comparisons below describe the preceding balance; the continuous exponential pricing rule remains in use.

Measured candidate, 30 November 2026. This supersedes the previous per-discovery price coefficients. Discovery requirements and income rewards are unchanged.

## What changed

The old recurring price was recalculated from the current product, a separately fitted coefficient and milestone rewards. Its first transition went from $3 levels to $1 levels, then $7 at Orange. Those resets are removed. Product Level now follows one continuous, increasing price curve. A discovery or milestone changes income without resetting or multiplying the quoted cost.

The configurable curve is exponential within each interval. Between anchors `(a, A)` and `(b, B)`, the ordinary price is `A × (B / A)^((level − a) / (b − a))`. Every level in that interval compounds by the same factor. Adjacent intervals share exactly the same endpoint price; later stages use gentler percentage growth so the larger discovery level gaps remain playable. Beyond the final anchor the curve continues at ×1.001 per level.

The game applies the world factor, industry investment factor and existing research discount, then rounds each individual level cost upward. Integer rounding can leave consecutive small prices equal, but they do not fall or jump merely because a product unlocks. An explicitly purchased research discount can still reduce prices as intended.

Bulk and MAX quotes sum those exact individual prices. Click/hold uses the same quote and purchase method. Existing funds, levels, discoveries, paid logistics, research and boosts are retained. Stock and outbound cargo keep their saved value. The save schema and offline shipping mechanics are unchanged.

Hearthwyn still requires Verdara level 300 and $15M. Packaging & Shipping keeps its ten deliberately spaced investments and its existing production/fleet/capacity/speed benefits; its normal sequence was also checked for increasing costs. No artwork, UI layout, effects, animations, camera or sound changed.

## Actual Verdara quotes

| Current level | Cost of the next level |
|---|---:|
| 1 | $3 |
| 8 | $3 |
| 9 | $3 |
| 10 | $4 |
| 11 | $4 |
| 24 | $4 |
| 25 | $4 |
| 26 | $4 |
| 28 | $5 |
| 30 | $6 |
| 40 | $11 |
| 49 | $22 |
| 50 | $24 |
| 51 | $26 |
| 74 | $170 |
| 75 | $185 |
| 99 | $1.293K |
| 100 | $1.403K |
| 299 | $1.8289M |
| 300 | $1.8907M |
| 999 | $1.9714T |
| 1000 | $2.0309T |
| 4799 | $2.0642e31 |
| 4800 | $2.0879e31 |
| 4801 | $2.0900e31 |
| 9999 | $3.7711e33 |

## Measured progression

The simulation spends only actual cargo-delivery receipts, purchases every level at its actual rounded cost, and includes real production, loading, outbound delivery and return trips. Baselines use no temporary boosts or prestige. The four spending policies cover levels, saving for logistics at their configured anchors, balanced development, and casual five-minute check-ins. Corporation runs allocate shared income across owned worlds.

| Product | Target gap | Previous corporate gap | New corporate gap | New elapsed | Isolated balanced gap |
|---|---:|---:|---:|---:|---:|
| 2. Banana | 15s | 10s | 10s | 10s | 10s |
| 3. Orange | 15s | 13s | 39s | 49s | 39s |
| 4. Strawberry | 30s | 39s | 39s | 1m 28s | 39s |
| 5. Blueberry | 30s | 27s | 40s | 2m 8s | 40s |
| 6. Watermelon | 40s–1m | 51s | 51s | 2m 59s | 51s |
| 7. Pineapple | 40s–1m | 51s | 51s | 3m 50s | 51s |
| 8. Mango | 40s–1m | 49s | 1m 3s | 4m 53s | 1m 3s |
| 9. Cherry | 40s–1m | 50s | 45s | 5m 38s | 45s |
| 10. Peach | 40s–1m | 49s | 1m 3s | 6m 41s | 1m 3s |
| 11. Kiwi | 2m | 3m 5s | 2m 56s | 9m 37s | 2m 33s |
| 12. Grape | 2m 20s | 2m 15s | 2m 15s | 11m 52s | 4m 13s |
| 13. Dragon Fruit | 2m 40s | 2m | 2m | 13m 52s | 4m 44s |
| 14. Pomegranate | 3m | 1m 59s | 2m 15s | 16m 7s | 4m 50s |
| 15. Starfruit | 3m 20s | 2m | 2m 30s | 18m 37s | 5m 36s |
| 16. Passion Fruit | 3m 40s | 4m 12s | 4m 12s | 22m 49s | 5m 40s |
| 17. Lychee | 4m | 4m 33s | 3m 43s | 26m 32s | 6m 7s |
| 18. Durian | 4m 20s | 3m 1s | 4m 24s | 30m 56s | 5m 25s |
| 19. Golden Apple | 4m 40s | 4m 31s | 5m 51s | 36m 47s | 6m 30s |
| 20. Ruby Cherry | 5m | 5m 2s | 6m 50s | 43m 37s | 5m 28s |
| 21. Crystal Grape | 10m | 15m 32s | 11m 16s | 54m 53s | 11m 33s |
| 22. Rainbow Melon | 10m 21s | 11m 27s | 12m 10s | 1h 7m 3s | 16m 30s |
| 23. Frostberry | 10m 41s | 16m 17s | 12m 25s | 1h 19m 28s | 16m 57s |
| 24. Honey Peach | 11m 2s | 8m 36s | 13m 15s | 1h 32m 43s | 20m 44s |
| 25. Moonberry | 11m 23s | 5m 42s | 10m 24s | 1h 43m 7s | 21m 28s |
| 26. Sunfruit | 11m 43s | 9m 31s | 8m 24s | 1h 51m 31s | 19m 45s |
| 27. Silver Pear | 12m 4s | 18m 31s | 16m 20s | 2h 7m 51s | 17m 26s |
| 28. Giant Strawberry | 12m 25s | 19m 18s | 17m 2s | 2h 24m 53s | 14m 57s |
| 29. Emerald Kiwi | 12m 46s | 17m 55s | 22m 27s | 2h 47m 20s | 18m 5s |
| 30. Royal Pineapple | 13m 6s | 27m 2s | 25m 39s | 3h 12m 59s | 18m 4s |
| 31. Electric Lemon | 13m 27s | 10m 37s | 11m | 3h 23m 59s | 19m 35s |
| 32. Bubblegum Grape | 13m 48s | 15m 7s | 11m 55s | 3h 35m 54s | 21m 24s |
| 33. Glowing Raspberry | 14m 8s | 11m 2s | 10m 43s | 3h 46m 37s | 19m 18s |
| 34. Cotton Candy Melon | 14m 29s | 13m 46s | 13m 7s | 3h 59m 44s | 20m 13s |
| 35. Jelly Orange | 14m 50s | 8m 12s | 11m 27s | 4h 11m 11s | 19m 52s |
| 36. Cloudberry | 15m 10s | 11m 36s | 12m 10s | 4h 23m 21s | 26m 44s |
| 37. Mystery Mango | 15m 31s | 8m 57s | 13m 46s | 4h 37m 7s | 25m 39s |
| 38. Prism Apple | 15m 52s | 17m 33s | 14m 40s | 4h 51m 47s | 23m 59s |
| 39. Sparkling Peach | 16m 12s | 16m 21s | 13m 50s | 5h 5m 37s | 23m 1s |
| 40. Midnight Plum | 16m 33s | 18m 13s | 15m 25s | 5h 21m 2s | 24m 39s |
| 41. Floating Banana | 16m 54s | 14m 25s | 21m 37s | 5h 42m 39s | 32m 46s |
| 42. Starlight Strawberry | 17m 14s | 20m 54s | 20m 54s | 6h 3m 33s | 22m 41s |
| 43. Phoenix Peach | 17m 35s | 19m 26s | 17m 5s | 6h 20m 38s | 24m 5s |
| 44. Aurora Berry | 17m 56s | 17m 8s | 16m 47s | 6h 37m 25s | 26m 38s |
| 45. Crystal Dragon Fruit | 18m 17s | 20m 3s | 18m 27s | 6h 55m 52s | 27m 3s |
| 46. Lunar Lychee | 18m 37s | 19m 29s | 23m 35s | 7h 19m 27s | 27m 46s |
| 47. Meteor Melon | 18m 58s | 12m 55s | 18m 7s | 7h 37m 34s | 27m 1s |
| 48. Enchanted Fig | 19m 19s | 19m 26s | 18m 55s | 7h 56m 29s | 24m 54s |
| 49. Dreamfruit | 19m 39s | 21m 30s | 19m 44s | 8h 16m 13s | 25m 17s |
| 50. Celestial Cherry | 20m | 20m 14s | 26m 40s | 8h 42m 53s | 31m 40s |

The median measured later Verdara gap is 15m 25s. Gaps outside the requested 10–20 minute band with 30 seconds of diagnostic tolerance: Product 26: 8m 24s; Product 29: 22m 27s; Product 30: 25m 39s; Product 41: 21m 37s; Product 42: 20m 54s; Product 46: 23m 35s; Product 50: 26m 40s. These are disclosed differences, not hidden timers. Later exact targets remain experimental.

Orange can take longer than before because its levels no longer drop to $1 after Banana. This is a deliberate consequence of the requested steadily rising prices. The exact introductory differences appear above. No automatic unlocks, free levels or fictitious income compensate for that change.

| Policy / scenario | Product 10 elapsed | Product 20 elapsed | Product 50 elapsed | Median purchase gap | Longest purchase gap |
|---|---:|---:|---:|---:|---:|
| levels | 7m 44s | 1h 47m 29s | 2d 21h 43m | 54s | 4m 12s |
| shipping | 6m 47s | 54m 46s | 11h 16m 16s | 8s | 3m 53s |
| balanced | 6m 41s | 57m 47s | 12h 7m 31s | 9s | 27s |
| casual | 22m 2s | 1h 32m 1s | 12h 52m | 5s | 4m 54s |
| Corporation balanced | 6m 41s | 43m 37s | 8h 42m 53s | 2s | 13s |
| Corporation casual | 22m 2s | 1h 22m 1s | 9h 12m | 1s | 4m 44s |

## Expansion and logistics

| Planet | Balanced unlock | Casual unlock |
|---|---:|---:|
| Verdara | start | start |
| Hearthwyn | 8m 56s | 22m 3s |
| Silkora | 3h 12m 22s | 3h 2m |
| Emberfall | 4h 18m 48s | 3h 57m |
| Stridion | 5h 35m 47s | 5h 27m |
| Crispora | 6h 56m 58s | 6h 37m 5s |
| Siporia | 8h 53m 2s | 8h 37m 2s |
| Glacielle | 11h 47m 10s | 10h 37m 2s |
| Ludara | not reached | not reached |
| Rootara | not reached | not reached |
| Florielle | not reached | not reached |
| Luminelle | not reached | not reached |
| Oakmere | not reached | not reached |
| Coppera | not reached | not reached |
| Lorehaven | not reached | not reached |
| Playrion | not reached | not reached |
| Voltaris | not reached | not reached |
| Geodara | not reached | not reached |
| Aurellia | not reached | not reached |
| Relicara | not reached | not reached |
| Pawmera | not reached | not reached |
| Trailora | not reached | not reached |
| Veloce | not reached | not reached |
| Gearion | not reached | not reached |
| Elixara | not reached | not reached |
| Runeth | not reached | not reached |
| Skylantis | not reached | not reached |
| Xenora | not reached | not reached |
| Aeonara | not reached | not reached |
| Paradoxia | not reached | not reached |

| Verdara packaging milestone | Balanced corporation purchase |
|---|---:|
| 1 | 3m 13s |
| 2 | 10m 53s |
| 3 | 26m 49s |
| 4 | 1h 5m 30s |
| 5 | 2h 11m 46s |
| 6 | 3h 36m 27s |
| 7 | 4h 43m 54s |
| 8 | 5h 35m 56s |
| 9 | 7h 27m 30s |
| 10 | 9h 18m 47s |

The corporation has 8 owned production planets after 12h. Its busiest minute contains 15 discoveries across all planets. New-world catch-up bursts remain possible because the shared wallet can fund earlier products. Level-only players are slower when they omit logistics; casual visits deliberately batch purchases. The twelve-hour campaign does not validate every later world or repeated prestige.

## Offline and verification

An actually developed Product-20 factory earns $79.59Qa over eight hours away, enough for 330 further levels under the new prices. Reloading the checkpoint grants $0 extra. No levels are purchased automatically.

Regression coverage checks every ordinary level quote on all thirty planets through level 10,000 for finite, nondecreasing prices; checks constant exponential ratios and continuous endpoints; verifies exact rounded bulk/MAX payments; and preserves saved state, cargo and paid logistics. The regular suite also covers holding, actual deliveries, discovery rewards, prestige, additive boosts and offline equivalence.

Configuration: `src/cosmic/discoveryPacing.js` contains the price anchors and final growth rate; `src/cosmic/economyConfig.js` contains world/industry/research scaling; `src/cosmic/packaging.js` contains logistics investments. `scripts/calibrate-discovery.mjs` now fits continuous anchors while preserving their increasing order; it cannot restore the old per-product price resets.

Reproduce:

```powershell
node scripts/discovery-pacing.mjs 168 --out=EXPONENTIAL_COST_RESULTS.json
node scripts/discovery-pacing.mjs 12 --profile=balanced --campaign --out=EXPONENTIAL_COST_CAMPAIGN.json
node scripts/discovery-pacing.mjs 12 --profile=casual --campaign --out=EXPONENTIAL_COST_IDLE_CAMPAIGN.json
node scripts/discovery-idle-return.mjs --out=EXPONENTIAL_COST_IDLE_RETURN.json
node scripts/exponential-cost-report.mjs
npm test
npm run build-nolog
```
