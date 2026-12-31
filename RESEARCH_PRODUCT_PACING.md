# Product research tree and pacing

All 108 recipes retain stable IDs, ingredients, outputs and artwork. The 115 research nodes now form an acyclic graph with one starting node: Juice Pressing. Fruit splits into berry preservation and blended drinks, then merges into advanced packaging. Bakery opens after Juice Pressing, Fruit Pureeing, Berry Reduction, Orchard Blending and Tropical Extraction. The remaining industries advance along Food & Drink, Everyday Goods, Industry and Frontier branches; all three recipes within each industry have a sequential prerequisite. Crafted ingredients add their actual recipe prerequisites as well. Workshop improvements and freight remain side branches.

The Research screen shows a connected tree for the selected product branch, its prerequisite ancestors and neighboring branch entrances. Dashed cards are context from another branch. Parent links switch to the correct branch. Fixed node widths, independent tree scrolling and a persistent inspector prevent the collection from collapsing into a long list or unreadable columns.

## Balance parameters

- Product level prices retain the existing smooth exponential base curve. A continuous premium is 1.00 at levels 1-75, 1.10 at 300, 1.18 at 1000, and 1.25 at 4800 and above. There are no price resets.
- Production level growth is 0.18 instead of 0.22; starting output is still 0.8 units/second. This trims growing throughput rather than slowing the first shipment.
- Research quotes add 10% to their existing fixed investment references, which also follow the gradual price premium.
- Recipes with a base duration of at least 15 seconds take 12% longer before speed research and integer rounding. Apple Juice and Strawberry Puree keep their introductory durations. Already-running jobs retain their saved batch times, inputs, refunds and output.
- Discovery multipliers, milestone rewards, material quantities, planet unlock requirements and prices, ship properties, packaging benefits and offline limits are unchanged.

## Actual simulation results

Fresh Verdara, no gifted cash/materials, no boosts/prestige/retired research. Every purchase uses actual delivery receipts, paid independent ships, current upgrade quotes, ingredient inventory and crafting. Prepared/reactive players can act each second and revise plans each minute; casual players check for 30 seconds every ten minutes after the opening ten minutes. Prepared players look ahead one nearby material tier; reactive players prepare only their current tier. The policy keeps producing an ingredient until it arrives at Earth, avoiding the old probe's mistake of treating a planet-side backlog as usable input. Four ships maximum are bought explicitly as packing develops.

| Strategy | Level 1500 before | After | Change |
|---|---:|---:|---:|
| prepared | 51m 00s | 58m 58s | +15.6% |
| reactive | 57m 08s | 59m 46s | +4.6% |
| casual | 170m 05s | 170m 05s | +0.0% |
| money-only | 3m 45s | 3m 46s | +0.4% |

| Verdara level | Prepared before | Prepared after | Reactive before | Reactive after |
|---|---:|---:|---:|---:|
| 300 | 2m 19s | 2m 20s | 2m 19s | 2m 20s |
| 500 | 2m 41s | 2m 42s | 2m 41s | 2m 42s |
| 600 | 4m 43s | 4m 58s | 4m 32s | 4m 43s |
| 800 | 9m 54s | 9m 55s | 12m 00s | 13m 01s |
| 1000 | 24m 39s | 24m 40s | 25m 53s | 27m 06s |
| 1250 | 43m 23s | 44m 37s | 42m 49s | 44m 58s |
| 1500 | 50m 59s | 58m 57s | 57m 07s | 59m 45s |

Hearthwyn first becomes affordable at 2m 20s before and 2m 24s after for this aggressive policy. It is not purchased in this controlled single-planet comparison. All tested default material-based strategies reach the goal; none stalls.

The diagnostic money-only profile deliberately disables material requirements and still reaches level 1500 in under four minutes. This exposes how strongly discovery revenue outgrows the historical cash curve; it is not the current default gameplay. A modest cash premium alone cannot fix that historical mode. Material planning and ordered research remain the effective progression gates. Ten-minute check-ins land on the same completion visit, so small formula changes do not imply a measurable delay for every idle schedule.

These are controlled policy comparisons through level 1500, not a prediction of a human campaign or all thirty planets. All research/ingredient chains are separately tested for reachability with developed planets, and the full graph is tested for cycles and valid layout. Later multi-planet campaign timelines and human playtesting remain necessary before treating this as final balance.

## Save compatibility

Old valid research graphs migrate to researchTreeVersion 2. Previously paid nodes are recorded in retainedResearch and stay complete without granting their newly added parents, speed bonuses or stations for free. Recipe knowledge, inventory, cargo, funds, discovery records and paid crafting contracts are preserved. New purchases must satisfy all current prerequisites and discover their raw ingredients. Invalid old prerequisite graphs still fail validation.

## Reproduce

```powershell
node scripts/research-progression-balance.mjs before prepared before.json
node scripts/research-progression-balance.mjs after prepared after.json
# Repeat with reactive, casual and money-only. The script changes historical knobs only inside its own Node process.
npm.cmd test
npm.cmd run build-nolog
```

Configuration: src/cosmic/researchProgression.js, economyConfig.js and discoveryPacing.js. Graph/layout: craftingResearch.js and craftingResearchLayout.js. Results: RESEARCH_PRODUCT_PACING.json.

Validation: 573 tests pass, including every research purchase, save migration, actual crafting, shipping, cancellation, and online/offline parity. The production build succeeds with its existing chunk-size warning. Browser checks at 1920x1080 and 1280x800 cover six focused branches, visible connectors, node overlap checks, parent navigation, single purchases, duplicate-click protection and locked bakery research.
