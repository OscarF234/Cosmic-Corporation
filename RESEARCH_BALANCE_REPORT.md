# Research tree and balance

Candidate: 30 November 2026. This extends the additive discovery rebalance without changing product prices, discovery bonuses, planet costs, artwork, the bottom dock or the camera.

## Structure

The tree now contains 28 technologies: the ten existing foundations/expansion technologies and eighteen optional industry refinements. Each of Manufacturing, Logistics and Business gains six connected upgrades. Materials and Drives still meet at Orbital Infrastructure; Infrastructure and Catalog Intelligence lead to Curvature, followed by Commerce. Exotic Matter remains a separate Materials descendant unlocked after prestige. None of the new refinements is required to purchase an existing technology.

Purchases require only explicit connected parents. Refinement tiers are staged across one, two, three, four and six owned worlds. Existing Infrastructure, Curvature and Commerce gates remain two, three and six worlds. The quest guide follows the direct expansion path. Section shortcuts reach foundations, optional industry research and space/prestige. Long prerequisite connections follow empty rails rather than crossing research cards.

## Costs and earned discounts

Prices are fixed investments derived from a configured reference world, Product Level price and number of level investments. They follow future economy tuning but never the player’s current wealth or playtime. Prices round up to readable values. The ten existing technologies keep their prices and effects; new research fills the former five-minute-to-two-hour gap and extends into later expansion.

One earned quest point still discounts a purchase by 1%, up to 25 points / 25%. Points are spent only on a successful purchase. New effects are modest: individual bonuses range from 8–15%, plus two separate 3% Product Level discounts. They multiply once using the existing research effect calculation. Buying all eighteen adds approximately ×1.82 sale value, ×1.59 production, ×1.42 capacity and ×1.33 ship speed; Product Level costs become 5.91% lower than the same corporation without the new refinements. There is no factorial stacking or universal profit cap. Actual delivered gains remain subject to transport/production bottlenecks.

| Research | Prerequisites | Fixed base price | Campaign purchase time |
|---|---|---:|---:|
| Precision Assembly | Starting branch | $200 | 1m 54s |
| Expanded Cargo Bays | Starting branch | $300 | 1m 55s |
| Corporate Charter | Starting branch | $400 | 2m 7s |
| Advanced Materials | Precision Assembly | $50K | 4m 50s |
| Ion Drives | Expanded Cargo Bays | $200K | 5m 1s |
| Catalog Intelligence | Corporate Charter | $20K | 3m 49s |
| Quality Assurance | Advanced Materials | $250M | 11m 31s |
| Smart Manifests | Ion Drives | $400M | 12m 16s |
| Market Insight | Catalog Intelligence | $500M | 12m 17s |
| Lean Workflows | Quality Assurance + 2 worlds | $80B | 28m 37s |
| Route Optimization | Smart Manifests + 2 worlds | $100B | 29m 29s |
| Bulk Procurement | Market Insight + 2 worlds | $150B | 29m 30s |
| Flexible Automation | Lean Workflows + 2 worlds | $10T | 1h 11s |
| Modular Containers | Route Optimization + 2 worlds | $15T | 1h 28s |
| Brand Licensing | Bulk Procurement + 2 worlds | $15T | 1h 29s |
| Precision Cultivation | Flexible Automation + 3 worlds | $8Qa | 1h 59m 44s |
| Predictive Navigation | Modular Containers + 3 worlds | $10Qa | 1h 59m 46s |
| Demand Forecasting | Brand Licensing + 3 worlds | $15Qa | 1h 59m 47s |
| Molecular Fabrication | Precision Cultivation + 4 worlds | $10Qi | 3h 29m 51s |
| Orbital Cargo Hubs | Predictive Navigation + 4 worlds | $15Qi | 3h 29m 52s |
| Interplanetary Exchange | Demand Forecasting + 4 worlds | $15Qi | 3h 29m 53s |
| Stellar Synthesis | Molecular Fabrication + 6 worlds | $4.0000e28 | 7h 37m 44s |
| Slipstream Corridors | Orbital Cargo Hubs + 6 worlds | $5.0000e28 | 7h 39m 43s |
| Galactic Contracts | Interplanetary Exchange + 6 worlds | $6.0000e28 | 7h 39m 47s |
| Exotic Matter | Advanced Materials + After prestige | $250T | not reached |
| Orbital Infrastructure | Advanced Materials + Ion Drives + 2 worlds | $400T | 1h 21m 22s |
| CURVATURE PROPULSION | Orbital Infrastructure + Catalog Intelligence + 3 worlds | $500Qa | 2h 35m 2s |
| Interstellar Commerce | CURVATURE PROPULSION + 6 worlds | $600Sp | 6h 55m 31s |

## Actual simulation

The real shipping and purchase simulation starts at $25. No temporary boosts, free money, automated discovery timers or theoretical-income credits are used. The active policy buys individually priced upgrades and limits research to 15% of current cash, selecting the cheapest available branch. This is one reasonable strategy, not a claim that every player buys research at these times.

| Product investment strategy | Verdara Product 10 | Product 20 | Product 50 |
|---|---:|---:|---:|
| levels | 7m 39s | 1h 29m 24s | not reached |
| shipping | 6m 47s | 47m 1s | 8h 29m 26s |
| balanced | 6m 32s | 50m 11s | 9h 20m 53s |
| casual | 17m 18s | 1h 17m 2s | 9h 42m |

The balanced introduction reaches Product 10 in 6m 32s; later first-world discoveries have a median interval of 17m 24s. Before adding refinements the same strategy reached Product 10 in 6m 32s and Product 50 in 10h 50m 7s. Early purchases/discoveries are preserved; optional research speeds up longer-term investment.

The 24h campaign reaches 10 worlds (previous tree: 8). Infrastructure is purchased at 1h 21m 22s, Curvature at 2h 35m 2s, and Commerce at 6h 55m 31s. All eighteen optional refinements are purchased by 7h 39m 47s; this is an optimizer timeline, not a mandatory purchase order.

| New planet | Elapsed |
|---|---:|
| Hearthwyn | 7m 35s |
| Silkora | 1h 59m 41s |
| Emberfall | 3h 29m 49s |
| Stridion | 4h 35m 27s |
| Crispora | 5h 58m 32s |
| Siporia | 7h 39m 44s |
| Glacielle | 9h 8m 19s |
| Ludara | 11h 37m 24s |
| Rootara | 16h 43m 30s |

Limitations: an established corporation can buy several cheap refinements close together, especially after a new-world gate opens. The first three starter technologies are still introductory choices, not permanent specialization locks. Late tiers require expansion, so deliberately staying on one planet exposes only the first refinement tier. The level-only strategy neglects logistics and does not finish the collection in twenty-four hours. No prestige is performed by this policy; post-prestige Exotic Matter timing remains unmeasured. Simulations guide tuning, not replace player feedback.

## Compatibility and checks

Old ordered and branch-era saves keep researched technologies, permanent effects, money, unspent points and cargo. No new prerequisite IDs were added to existing nodes, so already-purchased branches remain valid. Higher owned-world requirements affect future purchases only. Research applies once to new production/transport plans and never reprices existing goods or credits unsold cargo as cash. Prestige retains research.

Browser checks passed at 1920×1080, 1280×800, 900×700: 28 cards, 27 connections, no node overlaps, no connection-through-card crossings, no desktop horizontal overflow, buttons at least 38px high, working section shortcuts, independent branches, accurate charges and reopening. Runtime exceptions: 0. Screenshots are listed in RESEARCH_EXPANDED_BROWSER.json. Smaller windows scroll inside the existing research modal.

The complete suite reports 379 passes and the same two unrelated map-harness failures (`cargoFlightPoint` missing from its test context). New tests verify all eighteen optional effects stack exactly once, existing core research can be completed without them, world gates, old-save compatibility, cargo preservation and exact live/offline replay after buying refinements. The production build passes with the existing Phaser chunk-size warning. No shared scene files were edited.

Configuration: ECONOMY.researchCosts and researchWorldRequirements; pricing/positions in researchBalance.js; optional technology definitions in researchExtensions.js; existing effects/prerequisites in data.js; authoritative quotes in simulation.js. Only research rendering in researchTree.js/researchList.css changes; the planetary dock, artwork, sounds, camera and production mechanics are preserved.

Reproduce:

```powershell
node scripts/discovery-pacing.mjs 24 --out=RESEARCH_EXPANDED_STRATEGIES.json
node scripts/discovery-pacing.mjs 24 --profile=balanced --campaign --out=RESEARCH_EXPANDED_CAMPAIGN.json
# Start a dedicated QA Chrome profile with CDP, and the game on localhost:8091.
node scripts/cosmic-research-tree-check.mjs
node scripts/research-balance-report.mjs
npm.cmd test
npm.cmd run build-nolog
```
