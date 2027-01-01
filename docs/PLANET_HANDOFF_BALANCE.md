# Planet handoff balance

The former pricing curve multiplied starter-level prices by a planet's value factor. It did not account for the established department funding that planet. Hearthwyn's first ten levels consequently cost less than a hundredth of a second of Verdara's reference income; the mismatch grew on later worlds.

`src/cosmic/planetPacing.js` adds a fixed corporate investment curve for every planet after Verdara. Its reference combines local output with the preceding planet at its actual expansion prerequisite. As frontier discoveries accumulate, it follows the existing one-return-per-two-discoveries cadence. Distance, product value, staggered revenue milestones and expected paid packing are included. The ordinary local curve remains a price floor. Prices remain nondecreasing and never depend on current cash, active boosts, elapsed time, or menus.

New-world packing and recipe research use the same funding context. The first packing reference on later planets is at least level 150, matching its introduction lesson. Verdara's original minute-scale price curve, product values, discovery multipliers and production formulas are unchanged by this pass.

## Quest order

1. Connect an export ship if the new planet needs one.
2. Reach its first discovery at level 10 before optional research or older-world lessons.
3. Return to an attainable older-world discovery.
4. Resume the new planet's next discovery, starting with level 25.

Further comeback threads prefer the most recently established older planet instead of always beginning with Verdara. The existing main-goal/Details presentation remains intact. Ingredient and research steps still explain how to reach a target without replacing its main level objective.

## Measured first handoff

Run `node scripts/planet-handoff-check.mjs`. This starts with the real $25, spends actual delivered cash, buys and assigns ships through the existing fleet APIs, and follows the quest guide. Ingredient upgrade costs alone are disabled to isolate monetary pacing. No cash, products, boosts or earnings are granted by the probe.

| Event | Elapsed time |
| --- | ---: |
| Establish Hearthwyn | 13:04 |
| Hearthwyn level 10 | 14:15 |
| Verdara level 375 | 15:16 |
| Hearthwyn level 25 | 16:55 |
| Hearthwyn level 50 | 20:46 |

The first bakery discovery takes 71 seconds after establishment. Its next two discoveries, plus the Verdara return, fit within eight minutes. Full measurements are in `docs/planet-handoff-report.json`.

This is a controlled cash/quest handoff, not a complete 30-planet campaign timing claim. Ingredient crafting, ship choices, optional investments, extra production, boosts and banked savings affect actual sessions. Existing wealthy saves can still buy faster; there are no waiting timers or resets.

## Verification and tuning

- `tests/cosmic-planet-handoff.test.js`: first-discovery investment and immediate introductory quests across all 30 planets, real first-handoff receipts, quote stability and save/load preservation.
- `tests/cosmic-exponential-costs.test.js`: nondecreasing finite prices through level 10,000 on every planet.
- `tests/cosmic-minute-pacing.test.js`: Verdara's full collection cadence and offline consistency.
- `PLANET_PACING.firstLevelSeconds` sets the initial ordinary level's reference cost; `discoveriesPerReturn` matches the quest comeback cadence.
- `MINUTE_PACING.investmentSeconds`, `researchSeconds` and `packingSeconds` set fixed earning-time budgets.

Existing money, levels, inventory and in-flight goods retain their saved values. Only future investment quotes change. Checkpoint `checkpoint/planet-balance-before-20270101` points to pre-change commit `38e04a9`.
