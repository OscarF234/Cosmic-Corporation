# Cash and crafting progression balance

This report records the initial cash/crafting rebalance with crafting at level
500. The subsequent level-250 progression update is documented in
[CRAFTING_250.md](CRAFTING_250.md); its current recipe stages supersede the stages
listed below. The before/after observations here remain archived unchanged.

## Findings and changes

The former cash curve funded each discovery/milestone segment from roughly 70
seconds of reference exports, even after material production began taking many
minutes. Recipe research also ignored its level requirement. Fruit research used
archived level anchors: Orchard Smoothie's intended stage was 1250, but its cash
price used level 700. This made future recipes inexpensive and prematurely
purchasable while crafting constrained almost every upgrade.

Cash prices now use gradually increasing, fixed investment budgets. Research
requires its configured level on its own source planet and is priced at that
stage. Cash, materials, discoveries and real deliveries still determine progress;
there are no timed unlocks or prices based on the player's bank balance.

Editable parameters live in `src/cosmic/progressionPressure.js`:

| Level | Export seconds budget per discovery/milestone segment |
|---:|---:|
| 1–250 | 70 |
| 500 | 240 |
| 800 | 420 |
| 1250 | 600 |
| 2000 | 720 |
| 4800 | 900 |
| 10000 | 1200 |

Budgets interpolate between anchors. Segment prices remain continuous and
nondecreasing. Research reference budgets rise from 120 seconds at level 500 to
240 at 1000, 300 at 1500 and 450 at 3000. Existing prerequisite price alignment
still applies. Ship pricing retains its separate research-investment default.
Production, sale values, discovery multipliers, level milestone rewards, material
quantities and crafting durations have not been reduced or increased.

## Actual simulation results

Run `node scripts/progression-pressure-balance.mjs` to regenerate
`progression-pressure-after.json`. `progression-pressure-before.json` is the
archived observation before this change, based on revision
`b00f94196128c0041656ec5bdcb2d715634d83ea`.

Both comparisons use the existing sustained-crafting simulation and actual
production, cargo round trips, delivered money, upgrade spending, research fees,
inventory and crafting queues. Fresh save, Verdara only, one courier, no gifted
resources or boosts. Prepared and reactive players reconsider their plans each
minute; the casual policy spends for 30 seconds every ten minutes after the
introduction. The money-only policy disables material fees solely to isolate the
cash curve; this is not a gameplay mode.

| Policy / milestone | Before | After |
|---|---:|---:|
| Money-only, level 500 | 15m18s | 19m09s |
| Money-only, level 1000 | 25m45s | 1h06m38s |
| Money-only, level 1500 | 33m32s | 2h00m11s |
| Prepared, level 500 | 15m18s | 19m09s |
| Prepared, level 750 | 39m03s | 55m49s |
| Prepared, level 1000 | 1h21m40s | 1h51m11s |
| Prepared, level 1500 | 3h21m16s | 4h11m22s |
| Reactive, level 1000 | 1h26m26s | 2h02m11s |
| Reactive, level 1500 | 3h29m44s | 4h45m31s |
| Casual, level 1000 | Not recorded | 4h20m00s |
| Casual, level 1500 | Not recorded | 9h50m01s |

Prepared wait distribution through level 1500:

| Constraint | Before | After |
|---|---:|---:|
| Money only | 13.9% | 43.4% |
| Materials only | 84.4% | 51.5% |
| Both | 1.7% | 5.0% |

Prepared play reaches 1500 about 25% later overall. Cash is now a meaningful
parallel constraint rather than a negligible fee. No tested policy became stuck.
Prepared play finishes about 12% sooner than reactive play. This supports
preparation without requiring it. Casual play also reaches the same stages with
long periods away; ordinary production and crafting continue between visits.

The single-planet, single-courier comparison deliberately holds fleet and
expansion strategy constant. It does **not** predict every corporation's exact
timing: other planets, additional ships, retail and supply boosts can improve
funding. Revisit these budgets after multi-planet human playtesting before
increasing material quantities further. Large existing cash reserves are kept,
so an old save may initially remain wealthier than a fresh run.

## Recipe purpose and reachability

The craft and research details now display their real upgrade use, derived from
the same material bands used by purchases. All 97 fruit/industry recipes pay for
planetary levels. The other 11 logistics recipes remain useful for ships,
research ingredients and planetary supplies.

| Verdara recipe | Research stage | First required upgrade |
|---|---:|---:|
| Pressed Apple Juice | 500 | 601 |
| Strawberry Puree | 750 | 801 |
| Blueberry Compote | 1000 | 1051 |
| Orchard Smoothie | 1250 | 1301 |
| Tropical Juice | 1500 | 1551 |
| Strawberry Cherry Preserve | 1750 | 1801 |
| Mixed Fruit Juice | 2000 | 2051 |
| Glazed Fruit Mix | 2250 | 2301 |
| Rainbow Smoothie | 2500 | 2551 |
| Corporate Fruit Crates | 3000 | 3101 |

Industry recipes follow their own world's stages at 500, 1000 and 1750. The third
recipe now enters upgrade costs at 1801 instead of 2051; earlier recipes remain
in later bands and ingredient chains. Automated coverage checks verify that all
97 upgrade recipes have their first direct use 51–101 levels after research.
The 115-node research audit reports no cycles, missing parents, price inversions
or missing ingredient prerequisites.

## Compatibility and validation

Already-purchased/legacy recipes remain accessible below the new purchase gates.
Stored goods, money and paid jobs are preserved. No save schema reset is needed.
Current quotes, hold purchases, offline receipts and research use the same
formulas. Regression tests cover atomic spending, material consumption, source
world gates, lifetime discoveries, queues and save/offline equivalence.

Research purpose and level requirements were checked at 1920×1080 and 1280×800;
the existing fixed popup and tree layout remain intact without horizontal page
overflow. Production build succeeds. The full suite has one pre-existing failure
in the Settings boost-inventory test: it still expects four retired generic
boost buttons; the game intentionally exposes one. That unrelated test was left
unchanged.
