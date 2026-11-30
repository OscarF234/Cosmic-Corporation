# Cosmic Corporation gameplay progression

> Historical design notes. Current purchase formulas, Hearthwyn's level-300 requirement, logistics investment spacing and measured discovery timelines are documented in [DISCOVERY_PACING_REPORT.md](DISCOVERY_PACING_REPORT.md).

This is candidate tuning for playtesting, not a claim that the balance is final.
Artwork, audio, effects, animation code, stylesheets and layout structure are outside this overhaul.

## Data and industry worlds

Earth remains headquarters. Thirty production planets each own exactly one department and fifty products: 1,500 lifetime collectibles. The original nine catalogs keep their names, order and IDs. The twenty-one supplied catalogs are in `src/cosmic/industryCatalogs.js`, with exact names/order and department-namespaced IDs to avoid collisions such as ?Titan Hauler?. Their illustrations are explicitly pending; the controls do not synthesize substitute art. Existing completed artwork is unchanged.

`industryWorlds` in `src/cosmic/data.js` defines stable save IDs, fictional display names, industries and optional cost/value/system/milestone overrides. There are ten systems of three planets. `homePlanetByDepartment` provides the unique industry lookup. The old Solar System IDs remain internal save keys, not naming requirements.

Expansion costs start at $1,200 and multiply by 7; world value multipliers grow by 3.2. Expansion therefore requires reinvesting across the corporation, rather than simply opening the next inexpensive producer. The previous world's required Product Level starts at 50 and grows by 25 per new system, reaching 275 at the final frontier. Starting with the third planet, expansion also requires a product discovery on an earlier world. The recent return rotates two worlds back, and every third frontier from the sixth planet adds a founding-industry return. Targets are catalog thresholds, not arbitrary click counts; no frontier requires a complete collection (the fiftieth product is level 4,800). First-system planets need no interstellar research; Curvature opens the remaining systems without a reset. Players can continue developing every owned planet independently.

## Three core upgrades

All live parameters are in `src/cosmic/economyConfig.js`. `progression.js` retains old curves/cost constants only for historical tooling and save migration, and delegates active catalog parameters to ECONOMY.

- **Product Level** (`value` internally, public alias `level`): the primary upgrade. Exactly summed ?1/?10/?100 bundles are atomic; MAX buys the exact affordable count. The cap is 10,000, allowing investment after collection completion. Product levels improve unit value and modestly improve baseline production.
- **Efficiency** (`speed`, alias `efficiency`): optional linear production improvement, +5.5% of base rate per level. Cost begins at $60 ? world value and grows by 1.65. Cap 50. Its diminishing return per dollar prevents mandatory continuous alternation with Level.
- **Fleet Size** (`transport`, alias `fleet`): one initial ship; each purchase adds an independent ship. Costs start at $300 ? world value and triple for each subsequent ship. Cap 24. The existing fleet control always buys one ship per click, independently of product bulk selection; holding it does not repeatedly buy ships. Engine purchases are retired.

The existing dock, collection, settings, research list and map layouts are retained. Only mechanic labels/bindings and factual descriptions change. All four bulk amounts are available from the beginning. Fleet readouts count ships, rather than describing a fictitious single growing ship.

### Value and cost formulas

For Product Level L, product index i is the last configured discovery threshold reached. Unit value before world/research/charter/milestone factors is:

`(.75 + max(0, L - 1 - i) ? .035) ? cumulativeDiscoveryMultiplier(i)`.

Each discovery multiplies the previous tier by `3.1 + .28 ? (i - 1)` for i ? 1, with a configurable ceiling of 18. All fifty current products have strictly increasing jumps, from ?3.1 to ?16.54. These bonuses are permanent; earning leadership is temporary because another planet can overtake it with its own discoveries.

Baseline production is `.8 ? (1 + .22 ? log2(1 + (L - 1)/25))`. Multiply by `1 + .055 ? (Efficiency - 1)` and permanent production research. Efficiency is useful, but levels alone support continued development.

A level's cost is the ceiling of the configured floor ($3) or:

`base unit value ? world factor ? .38 ? (2.5 + sqrt(L) ? .08) ? (1 + .6 ? discoveryFraction?) ? revenueMilestoneMultiplier^.9 ? researchCostBonus`.

Actual quotes and the strategy tools call this same implementation. The milestone cost exponent prevents the earlier runaway cheap-upgrade loop while letting reached milestones improve purchasing power. Manufactured stock and cargo retain their original values after any upgrade.

## Automatic milestones and discoveries

Product thresholds begin at 1, 10, 25, 50, 75, 100, 150, 200, 250 and 300. Later discovery gaps are 75, 100 and 150. Configurable milestone revenue factors multiply cumulatively:

| Base level | Additional factor | Cumulative factor |
|---|---:|---:|
| 50 | ?2 | ?2 |
| 100 | ?2.5 | ?5 |
| 200 | ?2 | ?10 |
| 500 | ?2.5 | ?25 |
| 1,000 | ?4 | ?100 |
| 2,000 | ?3 | ?300 |
| 3,500 | ?3 | ?900 |
| 5,000 | ?3 | ?2,700 |
| 7,500 | ?3 | ?8,100 |

Worlds cycle through level offsets 0, 10 and 20, so a nearby milestone can return an older industry to the lead. These bonuses are permanent within the run, automatic and multiplicative, with no additional purchase or decay timer.

`discoveries` is lifetime knowledge. `runDiscoveries` records the current run separately. Bulk purchases remember intermediate products. Discovery events include `firstTime` and all crossed product IDs; rediscoveries do not increment lifetime knowledge. Existing reveal filtering continues to suppress repeated lifetime reveals.

## Ships and real revenue

Each owned planet has an explicit ship array. Each ship has a stable globally unique ID, home planet ID, phase, timestamps, readiness time, and its own item/quantity/value inventory.

`loading ? outbound ? returning ? loading`

The initial departure is at four seconds. Ships load available FIFO goods up to their capacity. Only reaching Earth credits revenue and delivered statistics; cargo is then cleared and the return leg begins. Returning ships cannot collect stock or depart again. After reaching their home they spend one loading second before the next departure. A newly purchased ship can load while another is returning. Empty ships never mint shipments or earnings.

Each route uses the configured orbital distance (`220 + worldIndex ? 185` by default, matching the existing orbital bands) and distance/second, with research speed bonuses. Each leg is rounded up to integral simulation seconds. Capacity is `16 ? (1 + productIndex ? .045) ? researchCapacity ? legacyCapacityCredit`. Fleet size changes ship count, not ship speed. Steady transport throughput is `shipCount ? capacity / (outboundSeconds + returnSeconds + loadingSeconds)`; potential income is the lesser of production and that throughput, multiplied by current unit value.

Ships are attached to home IDs and simulation time, so the existing moving-orbit presentation cannot cause lost cargo or award money. The animation code is unchanged; its existing cargo view reads outbound ships. Return travel is authoritative simulation state, without introducing a new animation in this gameplay-only task.

The one-second deterministic clock, fractional carry and eight-hour offline cap remain. Offline replay executes the same ship state transitions as live play, never a production-rate ? elapsed-time shortcut. Cached production plans and quote costs avoid recalculating unchanged formulas. Empty loading ships skip unnecessary inventory scans. A local 30-world/720-ship eight-hour replay took about 3.6 seconds; this is a machine-specific measurement, not a performance guarantee.

## Objectives and rewards

The existing single-goal interface still guides discoveries, research, fleet milestones and expansion. Once ready, prestige is an optional objective. Requirements and reward definitions live in `quests.js` and `campaign.js`.

Automatic one-time lifetime quests cover a second product, a major milestone, a two-ship fleet and establishing each planet, plus production research, Curvature and the first prestige. Rotating return quests add three research points for recent-industry discoveries and a one-percent permanent income reward for founding-industry returns. Expansion gates remain effective on every prestige run, while the lifetime rewards cannot be claimed twice. There are no claim buttons, daily chores or repeated click requirements.

Research points automatically discount the next research purchase, up to 25% of its base price, using $25 per point; unspent points persist. Fleet and selected research/prestige quests grant small permanent income bonuses. Completed quest IDs persist, so reloads and prestige cannot farm rewards. Discounts and permanent-income effects are validated in saves. Quotes include a fleet quest's income benefit when forecasting that purchase.

## Optional prestige

Requires Interstellar Commerce, nine owned worlds and $10 billion actually delivered this run. It does not require all thirty worlds or completed collections. Continuing into further systems remains an alternative.

Reward is `floor(sqrt(runEarned/$1 billion))`, bounded to 1?100 charters per reset. Each charter adds 25% to the permanent charter income factor. It stacks multiplicatively with the separate permanent quest-income factor. Subsequent runs retain research, lifetime discoveries, quest claims, points, permanent income bonuses and lifetime statistics. Only cash, planet/fleet ownership, department levels, goods/cargo, rolling income, run discoveries and run earnings reset. The first industry restarts at $25/level 1 with one ship. Presentation preferences are unaffected.

## Save compatibility

The storage key and wrapper version remain unchanged. New state uses progressionVersion 4 / worldLayoutVersion 3. The historical validator first checks old curve versions 1?3 and layouts 1?2 against frozen historical world definitions, then migrates a cloned save. Import never mutates the supplied backup.

Every owned historical industry moves to its unique home. Duplicate instances merge their best product/efficiency levels and combine every stock lot at its manufactured quantity/value. Levels above the new Efficiency cap clamp to 50. Previously paid product bonuses become a retained multiplier when necessary. Retired engines become a fixed capacity credit; fleets above 24 become a capped fleet plus capacity credit. These conversions preserve investment benefits, not the old unbalanced income curve.

Mixed in-flight shipments split by industry without paying or repricing goods. Their remaining arrival times are retained. Extra historical simultaneous batches become temporary ships which retire after delivery and return, rather than creating permanent free ships. Rolling receipts merge onto the corresponding new industry home. Migration is idempotent. Current saves store ships once (no second serialized cargo ledger), and validate IDs, phases, inventory totals, empty return holds and bounded progression.

Validated-before-write saves, previous-good backups, storage error handling, import/export and reset safety remain. Reset explicitly clears all run and lifetime gameplay state while retaining sound/effect preferences and archived IdleEmpire storage.

## Balance tools and evidence

Run:

```sh
node scripts/economy-strategies.mjs 120
node scripts/economy-strategies.mjs 120 --decisions=30
node scripts/economy-strategies.mjs 480 --decisions=30 --no-prestige --json
node scripts/progression-check.mjs 60
```

The six policies prioritize newest planets, older nearby milestones, levels, Efficiency, fleet savings, or balanced payback. All periodically develop the same expansion objective, use actual quotes/purchases/round trips, and validate the resulting save. They record purchase/discovery cadence, planet unlock timestamps, ship purchases, milestones, per-world income contributions, transportation bottlenecks and prestige times. Decision frequency is explicit; a policy is not allowed free upgrades, instant cargo delivery or extra starting money.

`docs/cosmic-economy-report.json` and `BALANCE_REPORT.md` contain measured candidate results and caveats. Compare policies and perform human playtesting before selecting final values. The earlier candidate exposed runaway milestone pricing and negligible late-frontier value; the current candidate includes milestone cost pressure, world values tied to unlock-cost growth and gradual frontier level requirements. Fastest expansion is not proof of the most satisfying play style.

## Verification

Unit/integration coverage includes exact catalog cardinality/order, single-industry ownership, actual three-mechanic purchases, bulk/MAX boundaries, milestone stacking, multiple independent ships, return-state blocking, conservation of quantity/value, old-stock price retention, research order, one-time quests, prestige/reset boundaries, historical migrations, duplicate IDs/corrupt totals, backup recovery, offline/live equivalence, map access and existing control bindings. A dedicated browser probe checks all thirty worlds, three controls, ship phases, pending art, and save round trips without touching a player save.

## Return-to-industry tuning pass

The third planet requires Watermelon on Verdara (Product Level 100), in addition to developing Golden Crust. Before the sixth planet, return to Verdara for Peach at level 300 as well as upgrading the recent meat industry. Later returns cycle through other founding worlds. The existing current-goal control names the required product and navigates back to that planet; no layout or artwork changes are involved.

For example, with one ship per planet, Verdara at level 100 has about 68 times Hearthwyn's potential income at level 50. Hearthwyn at level 110 then earns about 2.46 times Verdara at 100. Upgrading Verdara to 200 returns the lead at about 36 times Hearthwyn 110, until Hearthwyn's level 210 upgrades overtake it again. Manufacturing values of already-stocked or in-flight goods never change.

The next five planet prices are $1,200, $8,400, $58,800, $411,600 and $2,881,200. Existing ownership, levels, discoveries, ships and quest rewards remain saved; this is a balance change, with no schema reset or countdown buffs. `docs/cosmic-returns-report.json` records the new one-hour comparisons. The preceding `cosmic-economy-report.json` is a historical baseline.
