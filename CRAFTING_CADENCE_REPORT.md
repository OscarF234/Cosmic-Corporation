# Crafting cadence and locked pages

Inventory, Exports, Craft, Research and production selection show LOCKED with Verdara Level 500 until the existing workshop unlock. Contents replace the lock when the milestone is reached.

## Unlock cadence

| Recipe | Verdara level |
| --- | --- |
| Pressed Apple Juice | 500 |
| Strawberry Puree | 750 |
| Blueberry Compote | 1,000 |
| Orchard Smoothie | 1,250 |
| Tropical Juice | 1,500 |
| Strawberry Cherry Preserve | 1,750 |
| Mixed Fruit Juice | 2,000 |
| Glazed Fruit Mix | 2,250 |
| Rainbow Smoothie | 2,500 |
| Corporate Fruit Crate | 3,000 |

Recipe research retains its prerequisites, ingredient payments and price formula. Prices now reference these earlier levels. Speed research unlocks at 650, 1800 and 3200; stations at 1150, 2100 and 3500.

Material requirements now have 16 stages, up from 10, on every planet. The opening raw-material stage lasts 100 levels, followed by a 200-level juice stage and 250-level stages through 2800. Later stages last 300-600 levels before the final sustained band. Recipes have at least 50 levels of preparation before first becoming a direct cost. Older recipes remain direct costs and ingredients in later chains.

Local industries use eight early catalog products across the same stage boundaries. Cash prices, product values, discoveries, shipping, recipe times, ingredient quantities, the Level 2000 split-production unlock and artwork remain unchanged. Existing IDs, learned recipes, inventory and running jobs remain valid; no save reset is required.

## Simulation results

Fresh single-planet saves. Actual CosmicSimulation prices, production, cargo deliveries, inventory, crafting and research costs. No gifts, boosts, prestige or retired research. Prepared/reactive plan once a minute; casual visits for 30 seconds every ten minutes after the introduction. Ingredient planning includes complete queued-batch inputs. Seven-day limit.

Times are total elapsed simulation time, not session-length targets. These are policy simulations, not substitutes for playtesting.

| Level | Money only | Prepared | Reactive | Casual |
| --- | --- | --- | --- | --- |
| 500 | 0:43:35 | 0:43:35 | 0:43:35 | 0:50:27 |
| 750 | 1:34:27 | 1:38:29 | 1:43:26 | 2:30:01 |
| 1000 | 2:30:00 | 2:34:24 | 2:45:19 | 4:10:00 |
| 1500 | 6:32:12 | 6:51:06 | 7:21:57 | 9:30:00 |
| 2000 | 11:29:58 | 11:58:22 | 12:52:13 | 15:50:00 |
| 2500 | 16:28:26 | 16:53:49 | 17:48:38 | 20:50:00 |
| 3000 | 20:19:34 | 20:47:53 | 21:44:28 | 24:40:00 |
| 4200 | 29:01:42 | 29:35:40 | 30:36:27 | 34:20:00 |
| 4800 | 33:26:10 | 34:00:14 | 35:03:10 | 39:10:00 |

| Strategy | Material-only blocked time | Cash-and-material blocked time | Average production change interval | Stuck |
| --- | --- | --- | --- | --- |
| prepared | 1:11:30 | 0:39:49 | 13.1 minutes | No |
| reactive | 2:03:12 | 1:24:51 | 6.2 minutes | No |
| casual | 0:26:08 | 0:01:02 | 26.0 minutes | No |

The material waiting counters cover active checks only; away time is counted separately. Prepared play adds about 34 minutes (1.7%) to the money-only full-collection time, while reactive play adds about 97 minutes (4.8%). Cash remains the primary pacing constraint. Casual play still finishes with substantial time away.

An initial casual run stalled because the simulated planner reserved ingredients for a smaller end-of-stage target while an existing larger batch waited for its full inputs. The planner now accounts for already queued batches. No production or queue mechanic was changed to fix the model.

## Verification

429 tests passed, including atomic material purchases across stages, all 30 planets, research reachability, save/offline behavior and feature locks. Browser checks at 1920x1080 and 1280x800 confirmed readable locks, no horizontal overflow, automatic unlocking, and Strawberry Puree becoming craftable at Level 750. The production build succeeds (existing large-chunk advisory).

Configuration: `src/cosmic/craftingConfig.js`, `craftingRecipes.js`, `craftingResearch.js`. Simulation: `scripts/sustained-crafting-balance.mjs`; detailed results: `CRAFTING_CADENCE_BALANCE.json`.
