# Minute-scale progression

This balance pass slows investment rather than slowing the simulation clock. Production, delivery timing, offline earnings, held upgrades and bulk buying still run normally. There are no forced waiting timers or prices based on the player's cash.

## Measured result

The previous continuous-buying probe reached Fresh Picks' final product at 231 seconds. In the new probe, the first discovery arrives at 75 seconds and the final product at 4,131 seconds (about 69 minutes). Across 53 distinct discovery/milestone moments, gaps range from 63 to 154 seconds, with a median of 77 seconds. Coinciding discovery and revenue milestones count as one moment.

The probe starts with the actual $25 and starter ship, spends actual delivered cash, buys packing upgrades when affordable and never activates boosts or grants funds. It checks purchases every second. Optional ingredient costs are disabled **only in this diagnostic** to isolate monetary pacing across all 50 products. The playable game retains its ingredient requirements, crafting and research gates. This is a controlled department test, not a full campaign completion estimate.

Banked money, more ships, other producing planets, research and boosts can shorten individual intervals. Minute-scale progression is a balance target, not an artificial lock; an existing wealthy save is not reset or denied its purchases.

## Numerical rewards

- Ordinary product levels add roughly 1% or less to sale value, plus modest gradual production improvement.
- Discoveries retain their integer extra-profit multipliers: x3, then x4, x5, x6 and x7 in ten-discovery groups. Normal discovery value improvements remain separate.
- Revenue milestones retain their substantial multiplicative rewards.
- Production & Packing retains its quoted increases to output, cargo hold and travel performance. Its fixed investment anchors now account for actual discovery earnings rather than the old triangular reward curve.
- Research and planet establishment receive fixed earning-time price floors. Recipes, crafting speed, station count and shipping equipment keep their existing practical benefits.

The new level-cost curve assigns each discovery or revenue milestone an investment segment. Prices grow geometrically within each segment and never reset down at a reward. Different planets' staggered milestones get separate segments. Costs account for a reasonable paid packing progression without charging based on upgrades currently owned.

## Tuning

`src/cosmic/minutePacing.js` contains the target budgets:

- `investmentSeconds`: 70; baseline investment between discoveries/milestones. Actual delivery cycles and spending make measured intervals longer.
- `researchSeconds`, `expansionSeconds`, `packingSeconds`: 80-second reference budgets.
- `firstLevelCost`, `startingBudget`, `boundaryGrowth`: opening prices and the small transition between segments.

`src/cosmic/economyConfig.js` contains ordinary-level value/production gains, discovery rewards and industry investment scaling. `referenceRevenue()` is only a fixed pricing reference; it never grants earnings. Actual cash still comes from the existing delivery and sale calculations.

## Testing

Run `node scripts/minute-pacing-check.mjs 4600 --packing --save` to regenerate `docs/minute-pacing-report.json` using the actual simulation. Run `node --test tests/cosmic-minute-pacing.test.js` for cadence, reward contrast, static pricing and save/offline parity checks.

For manual play, use a fresh test save or Settings' temporary progression tools; a funded old save naturally bypasses early saving. Hold Product Level to buy affordable levels, watch the next discovery bar, inspect the before/after sale-value figures, then compare Production & Packing's output/hold/travel figures. Existing progress, purchased bonuses and stored/in-flight goods retain their state; future production and purchases use the new tuning.

Checkpoint: `checkpoint/pacing-before-20261231` points to the pre-change Git HEAD. Concurrent fleet/supply/UI work is outside this pass.
