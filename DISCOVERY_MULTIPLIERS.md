# Integer discovery rewards

Product discoveries now apply actual integer profit multipliers to new output:

| Discovery number | Extra discovery profit |
| --- | --- |
| 1–10 | ×3 |
| 11–20 | ×4 |
| 21–30 | ×5 |
| 31–40 | ×6 |
| 41–49 | ×7 |

The starting product is not a discovery. Later ten-discovery bands continue the
same formula without a hard cap. Edit `ECONOMY.discoveryProfit` in
`src/cosmic/economyConfig.js`: `factor` controls the first boost,
`growthPerTier` its increase, and `tiersPerIncrease` the band size.

These bonuses multiply, rather than adding to a shared pool. The displayed
per-discovery boost is the actual factor applied, not a rounded fractional gain.
Bulk unlocks apply the crossed rewards once each. Regular product value growth,
revenue milestones and temporary boosts remain separate factors; the total change
in sale price can therefore differ from the advertised discovery bonus.

Costs and unlock levels were not raised to offset the stronger rewards. Packing
uses its prior fixed price reference so income tuning does not increase its cost.
Progression is faster, especially in the isolated no-materials economy probe;
real crafting requirements and manual purchases still apply in normal play.

Money, existing stock, crafted inventory and cargo retain their saved book values.
Previously reached levels reconstruct their stronger bonus for new production.
No additional save fields, reset, retroactive payment or duplicate unlock reward
is introduced. The save content compatibility fingerprint excludes income tuning.

The older additive discovery reports describe the previous balance and are now
historical. Current regression tests cover exact integer previews on all thirty
departments, bulk purchases, packing prices, delivery conservation, finite cosmic
values, save/load and offline/live equivalence.
