# Crafting at Verdara level 250

Inventory, crafting and research now open at level 250. The purchase reaching
250 remains money-only; the first material fee applies to level 251. Unlock
messages, feature locks and objective guidance read the configured unlock level.

Verdara's recipe stages, material bands and workshop speed/station research move
250 levels earlier together. The established gaps and recurring older materials
are preserved. Other planets retain their own level-500 material introduction
and their existing recipe stages. Split production remains a local level-2000
feature. Money prices, material quantities, ship mechanics and crafting durations
remain as in the preceding balance update.

| Recipe | Research level | First direct upgrade use |
|---|---:|---:|
| Pressed Apple Juice | 250 | 351 |
| Strawberry Puree | 500 | 551 |
| Blueberry Compote | 750 | 801 |
| Orchard Smoothie | 1000 | 1051 |
| Tropical Juice | 1250 | 1301 |
| Strawberry Cherry Preserve | 1500 | 1551 |
| Mixed Fruit Juice | 1750 | 1801 |
| Glazed Fruit Mix | 2000 | 2051 |
| Rainbow Smoothie | 2250 | 2301 |
| Corporate Fruit Crates | 2750 | 2851 |

Levels 251–350 use Apples. Existing higher material bands shift earlier, with
the final band still extending to level 10000. First crafting-speed research is
at 400; the second crafting station is at 900. These remain purchases requiring
money and any listed materials, rather than free rewards for reaching a level.

## Real-economy checks

Run:

```
node scripts/progression-pressure-balance.mjs --goal=1500 --hours=24 --output=docs/crafting-250-pacing.json
```

This uses actual production, delivery timing, money spending, research and
crafting. Fresh save, Verdara only, one courier, no boosts or resource grants.
Prepared/reactive policies plan each minute; casual play spends for 30 seconds
every ten minutes after the introduction. The money-only policy is a comparison
that disables material requirements; it is not an available gameplay mode.

| Milestone | Prepared | Reactive | Casual |
|---|---:|---:|---:|
| Reach 250 / open crafting | 10m10s | 10m10s | 10m10s |
| Research Apple Juice | 17m11s | 23m11s | 30m11s |
| Reach 500 | 40m03s | 42m33s | 2h00m00s |
| Reach 1000 | 2h47m06s | 3h11m40s | 7h50m00s |
| Reach 1500 | 4h34m00s | 5h40m45s | 13h00m01s |

Crafting becomes available roughly nine minutes earlier than in the previous
level-500 introduction. Actual recipe research still requires earned cash. All
tested policies reach 1500 within the observation window. Prepared play spends
39.5% of the run waiting only for money, 53.6% only for materials and 6.9% for both.
The cash curve is unchanged, while more crafting stages now occur before a
given level; prepared level-1500 progression is about 9% longer than the previous
4h11m22s run. These results describe one strategy and fleet configuration, not a
promise of identical timing for a multi-planet corporation.

## Compatibility

Recipe IDs, catalogs, inventory book values and paid crafting jobs are unchanged.
Purchased/legacy recipes stay learned. A previously locked save between levels
250 and 499 opens crafting when simulation resumes, preserving its levels,
money and discovery records. New boundary tests cover 249→250→251, first-recipe
research availability, unchanged local industry stages and old-save resumption.

The cash-only expansion probe now purchases the introductory research when its
objective points there, so the earlier crafting introduction cannot stall that
test player's handoff to Hearthwyn.

Production build succeeds. The final full run passes 626 of 629 tests. One is
the pre-existing retired-boost UI assertion. Two shared UI tests still use the
old level-500 unlock/Apple-tier fixtures; permission to update only those two
tests was requested under the shared-file rule, and they remain unchanged
pending that permission. The new level-250 boundary/save tests and the research
dependency audit pass.
