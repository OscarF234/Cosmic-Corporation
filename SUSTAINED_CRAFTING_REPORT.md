# Sustained crafting progression

This replaces the short Level 500-1000 material pilot. Cash upgrade formulas,
product catalogs, discovery rewards, artwork and camera behavior are unchanged.
New players no longer buy Corporate & Space Technologies or prestige. Their
previously purchased bonuses, charters, research records and lifetime discoveries
remain in existing saves. Expansion still requires ordinary cash and the existing
planet/return objectives, but never an unavailable retired research upgrade.

## Material stages

| Purchased levels | Verdara materials per level |
| --- | --- |
| 501-750 | Apple x3 |
| 751-1100 | Pressed Apple Juice x2 |
| 1101-1500 | Strawberry Puree x2 + Apple Juice x1 |
| 1501-2000 | Blueberry Compote x2 + Apple Juice x1 |
| 2001-2500 | Orchard Smoothie x2 + Strawberry Puree x1 |
| 2501-3000 | Mixed Fruit Juice x2 + Blueberry Compote x1 |
| 3001-3600 | Glazed Fruit Mix x2 + Apple Juice x1 |
| 3601-4200 | Rainbow Smoothie x2 + Orchard Smoothie x1 |
| 4201-4800 | Corporate Fruit Crate x2 + Compote x1 + Apple Juice x1 |
| 4801-10000 | Corporate Fruit Crate x3 + Mixed Fruit Juice x2 + Preserve x2 |

Other planets use the same longer boundaries and retain their local early-product
requirements. Every Verdara craft remains an ingredient in the final stage's
dependency chains; juice, compote and preserves also return as direct costs.
Requirements last 250-600 levels before the final sustained stage. Product
discoveries themselves still follow their existing thresholds.

## Research and production

Recipe research is spread from Levels 1000-4000, with Apple Juice available at
500. Speed upgrades unlock at 750, 2000 and 4000. Additional stations unlock at
1500, 3000 and 4800. Research prices retain the same formula, anchored to the new
levels. Existing quest points automatically discount crafting research using the
existing discount rules; they are spent once with the cash and materials.

Each planet unlocks split production at its own Level 2000. Before then, players
can choose one discovered product at 100%, follow newest discoveries, reserve
inventory and use autosell/excess-stock targets. Fractional settings and profile
restoration cannot bypass the lock. Older saved split plans remain stored; their
largest production share runs at 100% until that planet reaches 2000, when the
original plan becomes effective again. No stock or cargo is deleted.

Previously learned recipes remain available even if their new research milestone
is higher than the saved level. Older pre-research saves use historical recipe
levels for migration. Running jobs retain their durations and cancellation
refunds. Normal, live and offline simulation use the same material accounting.

## Simulations using the game engine

Run `node scripts/sustained-crafting-balance.mjs`. Results are in
`SUSTAINED_CRAFTING_BALANCE.json`. All scenarios start fresh, use actual cash
costs, per-product inventories, crafting dependencies, research payments, cargo
capacity and real delivery arrivals. No starting grants, temporary boosts,
retired research, prestige or additional planets are assumed. The money-only
control disables only upgrade materials and never buys workshop research.

Prepared play stockpiles up to 240 materials and looks ahead 150 levels; reactive
play stockpiles 60 after a stage begins. Active policies reconsider production
once a minute. Casual play has 30-second visits every ten minutes after the
opening. Before Level 2000 these policies alternate one raw product at 100% with
cash production. Afterwards, required ingredients can share 25% of production.
These policies approximate player choices; they do not unlock anything by time.

| Verdara level | Money-only control | Prepared | Reactive | Casual |
| --- | --- | --- | --- | --- |
| 500 | 0:43:35 | 0:43:35 | 0:43:35 | 0:50:27 |
| 750 | 1:34:27 | 1:39:25 | 1:45:44 | 2:40:00 |
| 1000 | 2:30:00 | 2:34:24 | 2:44:51 | 3:50:00 |
| 1500 | 6:32:12 | 6:46:38 | 7:08:06 | 9:00:00 |
| 2000 | 11:29:58 | 11:58:48 | 12:40:12 | 15:40:00 |
| 3000 | 20:19:34 | 20:55:22 | 21:24:42 | 24:20:00 |
| 4800 / all 50 products | 33:26:10 | 33:53:48 | 34:27:13 | 38:30:00 |

Prepared production changes average 16.4 minutes apart, reactive changes 7.2
minutes, and casual changes 28.5 minutes. Prepared play records 42m31s of checks
blocked only by materials and 28m58s blocked by both cash and materials. Prepared
crafting adds about 28 minutes to the control's full-collection timeline; reactive
play adds about an hour. All four final policies reach 4800 without a deadlock.

An initial run exposed a real automation stall: many duplicate waiting jobs
could fill the entire queue, preventing needed intermediate crafts from being
queued. Repeat targets now allow one waiting job per recipe. Stopping a target
removes its waiting automatic jobs while preserving manual and running jobs.
The revised run completes instead of stalling at Level 3960.

## Limits and next tuning choices

Removing old corporate research also removes its optional production, value and
shipping gains for fresh players. In the existing balanced discovery probe the
first ten products now take 11m24s; products 11-20 take roughly 8-17 minutes each,
and isolated later products roughly 35-75 minutes. This is slower than the old
research-assisted baseline. Multiple planets and earned boosts are deliberately
absent from these controlled comparisons and can make the real campaign faster.

Keep the broader stage boundaries and recipe reuse for playtesting. If late
single-planet sessions feel too slow, adjust cash-cost pacing or Packaging &
Shipping anchors before increasing per-level material quantities. If an older
craft feels too easy to stockpile, tune its recurring quantities individually.
The post-collection Level 4801-10000 stage is configured and tested for valid
ingredients, but its full elapsed-time balance was not simulated here. These
measurements are balancing evidence, not a claim that human pacing is final.

## Verification

All 424 repository tests pass. Coverage includes independent split locks, saved
split plans, learned-recipe migration, atomic spending, repeat-queue limits,
retired research/prestige protection, offline delivery/crafting, and permanent
discovery records. The production build passes with its existing chunk-size
advisory. Browser checks at 1920x1080 and 1280x800 verify crafting-only research,
no prestige controls, single-product selection before 2000, split controls at
2000, the lock on a second planet, and no horizontal modal overflow. Details are
in `SUSTAINED_CRAFTING_BROWSER.json`.
