# Return-to-industry balance report

Candidate measured 2026-11-29 using real game formulas. The previous overhaul report is retained as the historical baseline in `docs/cosmic-economy-report.json`. Current data is in `docs/cosmic-returns-report.json`.

## Gameplay changes

- New frontiers require meaningful discoveries on earlier planets. Recent returns rotate two worlds back; every third frontier from the sixth also revisits a founding industry. The current-goal control takes the player back to the required product.
- Return quests award research points or permanent income once per lifetime. The progression requirements recur after prestige, with no duplicate reward farming.
- Each discovery has a larger sale multiplier: ?3.1, ?3.38, ?3.66 and onward to ?16.54 for the final product. All reached multipliers stack. There is no timed decay. Another industry must develop its products to take the earning lead back.
- Planet costs begin at $1,200 and grow ?7, compared with $600 and ?3.2 previously. Prices for planets two through six are $1,200 / $8,400 / $58,800 / $411,600 / $2,881,200.

## One-hour strategy comparisons

Peak worlds includes worlds reached between snapshots and before prestige. Each policy periodically follows expansion requirements; its other decisions express its investment preference.

| Policy | Decision interval | Peak worlds | Lifetime products | Completed return quests | Discovery gap, 90th percentile |
|---|---:|---:|---:|---:|---:|
| newest | 10s | 9 | 69 | 9 | 150s |
| milestones | 10s | 8 | 60 | 8 | 120s |
| levels | 10s | 9 | 77 | 10 | 70s |
| efficiency | 10s | 8 | 58 | 7 | 150s |
| fleet | 10s | 8 | 63 | 8 | 150s |
| balanced | 10s | 8 | 63 | 8 | 150s |
| newest | 30s | 5 | 28 | 4 | 450s |
| milestones | 30s | 5 | 29 | 3 | 270s |
| levels | 30s | 6 | 39 | 5 | 240s |
| efficiency | 30s | 4 | 23 | 3 | 450s |
| fleet | 30s | 4 | 24 | 3 | 450s |
| balanced | 30s | 4 | 24 | 3 | 420s |

## Interpretation and open tuning points

- The active policies completed 7?10 return quests in an hour. They developed multiple older industries rather than advancing only the newest world. The first founding-industry return requires Peach on Verdara at level 300.
- Earning leadership changes substantially: Verdara level 100 earns about 68? Hearthwyn level 50 at one ship each; Hearthwyn level 110 overtakes Verdara 100 by about 2.46?. Verdara 200 leads Hearthwyn 110 by about 36?, until Hearthwyn 210 overtakes it. Tests cover both real export potential and unit values.
- Active policies had no purchase gaps longer than 20 seconds and 90th-percentile discovery gaps of 70?150 seconds. Slower policies still progressed across four to six worlds, but discovery gaps of four to seven-and-a-half minutes remain a playtest concern.
- Very frequent purchasing remains advantageous; the ten-second policies often spent every decision. The tool flags this instead of presenting frequent clicking as required play.
- Some newest-world income shares are intentionally small immediately after an older industry receives a discovery boost. Developing the newer collection can reverse this, as covered by leadership tests. Review how long these swings feel satisfying in play.
- Stronger sale scaling can reach the existing 100-charter prestige reward cap. Prestige has not been retuned in this pass; that interaction deserves review before treating this candidate as final balance.
- Existing stock/cargo values, lifetime discoveries, ownership and old quest rewards are retained. Current saves need no schema reset. New return rewards are validated alongside existing quest claims.

## Reproduce

```sh
node scripts/economy-strategies.mjs 60 --json
node scripts/economy-strategies.mjs 60 --decisions=30 --json
```

Tune `discoveryValue`, `expansion` and `returns` in `src/cosmic/economyConfig.js`; gates are generated in `campaign.js`, and quest rewards in `quests.js`. Tests cover price growth, rotating return requirements, quest navigation/rewards, save persistence, increasingly large discovery jumps, and temporary leadership reversals. Artwork, animation, audio, styles and layout code are outside this pass.
