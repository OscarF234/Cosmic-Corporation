# Build 5 integrated material crafting: implementation and balance report

## Baseline and scope

The active game uses commit `075ffdb` (Build 5) as its gameplay baseline. Its cash cost curve, planet roster/names, product catalogs, discovery multipliers, Packaging & Shipping, research order, prestige, camera and existing effects remain the foundation. Artwork was not regenerated or overwritten. A recovery snapshot and restored-file manifest are recorded in `MATERIAL_CRAFTING_BASELINE.json`.

The new material pilot applies only to Verdara Product Level purchases **501?1000**. Levels 1?500, other planets, Packaging & Shipping, and levels above 1000 keep their baseline cash requirements. Above 1000, money-only progression resumes until further bands are configured. This is an explicit vertical slice, not a finished late-game crafting economy.

Later customer-order, token and Universe 1 source files remain on disk, outside the active Build 5 module graph. Their original saved state is retained in `legacyFeatures.sourceState` during migration; their currencies and rewards do not participate in this system. Their historical tests are preserved in `docs/retired-feature-tests/`. This rollback restores Build 5 research rather than retaining the later research tree.


## Current controls and material costs

The Product Level purchase button contains the material icon and quantity beside its cash cost. Missing-material details and held quantities are available in its accessible label and tooltip. Materials & next band is a separate button directly above it. Material artwork reuses existing product illustrations (including representative icons for crafted materials); no image assets were created or overwritten.

Click the large planet product illustration, or focus it and press Enter/Space, to open a searchable production picker. Selecting a discovered product assigns it 100% of production and updates the illustration, name, sale value, rate and upgrade value preview. Follow newest discoveries restores the default. Split production / Exports opens that planet directly for fractional allocations. Storage and autosell policies remain explicit choices in Exports. Production switching, inventory and crafting unlock at Verdara level 500.

Each purchase costs unchanged Build 5 cash plus the following materials. Requirements are data-driven in `src/cosmic/craftingConfig.js`.

| Purchased levels | Material | Per level |
|---|---|---|
| 501-600 | Apple | 3 |
| 601-675 | Pressed Apple Juice | 2 |
| 676-750 | Strawberry Puree | 2 |
| 751-825 | Blueberry Compote | 3 |
| 826-900 | Orchard Smoothie | 3 |
| 901-950 | Mixed Fruit Juice | 3 |
| 951-975 | Glazed Fruit Mix | 4 |
| 976-1000 | Corporate Fruit Crate | 4 |

The first 500 levels, other planets, Packaging & Shipping and levels above 1000 retain money-only costs. Existing inventories and queued jobs remain valid. All ten recipes retain their ingredients, output of eight per batch, unlock levels 500-900 and durations 20-60 seconds per batch. Their chains reuse actual discovered Verdara fruit, juice, puree, compote, preserves and smoothies. Recipe definitions are in `src/cosmic/craftingRecipes.js`.

Automatic stock-target repeats now schedule at most two batches per job, so a single automatic job takes 20-120 seconds instead of tying up the serial workshop with a large batch. Queued outputs count toward the target. Manual Craft 1/10/100 and custom batches remain available; ingredients are consumed atomically when a job starts. Existing larger saved jobs finish unchanged.

## Simulation method

Run `node scripts/crafting-balance.mjs` for the machine-readable results in `MATERIAL_CRAFTING_BALANCE.json`. Every scenario starts fresh, uses actual cash costs, production, real round-trip cargo arrivals, per-product inventory, recipe dependencies and atomic level purchases. No starting cash/material grants, activated boosts, research, extra planets or prestige bonuses are assumed. These are controlled single-planet comparisons, not full-campaign forecasts.

Active players can buy up to 16 levels per second. All use the same buy-when-affordable packaging policy. Prepared play maintains up to 80 materials and considers the next band 70 levels ahead, diverting at most 20% of capacity among needed inputs; reactive play uses 40 materials after a requirement begins; crafting-heavy play uses a 100-material buffer and 45% capacity. The simulation target calculations include the new per-level quantities. Allocation decisions happen at most once a minute plus band transitions. Casual play uses 30-second visits every ten minutes after the first ten minutes.

## Milestone timelines (elapsed H:MM:SS)

| Verdara level | Money-only | Prepared | Reactive | Crafting-heavy | Idle money-only | Idle materials |
|---|---|---|---|---|---|---|
| 500 | 0:43:35 | 0:43:35 | 0:43:35 | 0:43:35 | 0:50:27 | 0:50:27 |
| 600 | 1:02:39 | 1:04:51 | 1:05:02 | 1:06:41 | 1:20:00 | 1:20:01 |
| 700 | 1:22:49 | 1:26:45 | 1:26:56 | 1:30:25 | 1:50:00 | 1:50:01 |
| 800 | 1:43:43 | 1:50:13 | 1:51:05 | 1:56:49 | 2:10:01 | 2:30:00 |
| 900 | 2:06:49 | 2:17:28 | 2:15:10 | 2:26:10 | 2:30:00 | 3:10:00 |
| 1000 | 2:30:00 | 3:02:48 | 3:10:10 | 3:07:30 | 3:00:00 | 4:00:00 |

## Waiting and production decisions

Waits below count active purchase checks where no level could be purchased that second, separating cash, materials and both. Away time is excluded from those wait categories. Income diversion is sampled expected autosell relative to the same current planet running 100% newest-product autosell, not fabricated earned revenue. Allocation counts measure actual percentage changes, not every decision check.

| Policy | Cash-only wait | Material-only wait | Both wait | Avg seconds/level | Allocation changes | Avg interval | Avg income diverted | Largest purchase gap |
|---|---|---|---|---|---|---|---|---|
| money-only | 2:16:44 | 0:00:00 | 0:00:00 | 9.01 | 0 | - | 0.00% | 0:00:28 |
| money-only-idle | 0:15:27 | 0:00:00 | 0:00:00 | 10.81 | 0 | - | 0.00% | 0:09:51 |
| prepared | 1:41:29 | 1:09:01 | 0:01:11 | 10.98 | 94 | 0:01:30 | 10.07% | 0:08:50 |
| reactive | 1:27:39 | 1:30:32 | 0:01:48 | 11.42 | 126 | 0:01:10 | 10.75% | 0:05:25 |
| crafting-heavy | 2:17:43 | 0:34:07 | 0:03:19 | 11.26 | 90 | 0:01:37 | 19.69% | 0:07:13 |
| mostly-idle | 0:11:59 | 0:06:15 | 0:00:19 | 14.42 | 17 | 0:11:13 | 15.79% | 0:10:00 |

The revised prepared finish is 3h02m48s: 32m48s (21.9%) slower than money-only and 29m08s slower than the previous one-material tuning. The stronger requirements are now a meaningful resource constraint, particularly for advanced chains. Prepared play is 7m22s faster than reactive play in these policies; crafting-heavy play finishes at 3h07m30s. Casual materials play finishes at 4h versus 3h for its matched money-only control. Every tested profile reaches 1000 without inaccessible ingredients or a permanent deadlock.

This increase has a real waiting cost: prepared play accumulates 1h09m01s of material-only blocked checks, and late dependency chains can produce purchase gaps of roughly 7-9 minutes for the active policies. Those are reported limitations, not a claim that the balance is final. The active optimizer also changes allocations frequently (roughly every 1-2 minutes); the casual player averages about12 minutes and leaves queues running between visits. Players can choose fixed allocations and larger buffers rather than following that optimizer. Higher token costs, faster cash scaling, or changes to the normal planet economy were not introduced.

## Accounting, saves and verification

Allocations cannot exceed 100%; the remainder follows the newest discovery. Ship capacity is shared between allocated streams and old waiting cargo. Only arriving cargo can sell or enter inventory, and those outcomes are mutually exclusive. Queues consume ingredients once and credit completed outputs once. Book values survive crafting and manual selling; ingredient spending aggregates duplicate IDs and rejects invalid or unrepresentable deductions. Inventory, allocations, profiles, stock targets and running/waiting jobs persist. Offline replay uses the same one-second simulation and existing 24-hour cap and clock protection. Prestige clears physical inventory/jobs while retaining allocation blueprints and lifetime discoveries.

Validation: 399 repository tests passed, including 23 dedicated material-crafting cases and a button-icon regression. Browser checks at 1920x1080 and 1280x800 exercised actual clicks on the product illustration, switching to Apple, restoring newest-product production, opening the inspector button, raw/crafted cost icons, a completed recipe, save persistence, and held purchases consuming 15 Apples for five levels. Both upgrade cards and their buttons remain visible without vertical or horizontal overflow. `MATERIAL_CRAFTING_BROWSER.json` records screenshots and assertions. Production build passes with the existing Vite chunk-size advisory; the receipt is `MATERIAL_CRAFTING_VERIFICATION.json`.

## Unified inventory and autosell

Earth HQ now has an Inventory button and an Inventory tab alongside Exports and Manufacturing. It lists every discovered planet product and accessible crafted material, including zero-stock entries, with images, stored quantity, book value, supplier, incoming cargo, a per-item autosell checkbox and manual selling. Search, type/supplier filters, in-stock filtering and pagination keep the full catalog manageable. Products still have to be produced and shipped; undiscovered or unproduced goods are not generated for free.

The master Autosell all products & crafted materials checkbox changes all current policies and a persistent default for future unlocks. Per-item overrides are supported; the master displays a mixed state if those overrides or the future-item default disagree. It applies beyond the current filters and page. Turning autosell off stores actual delivered goods and crafted outputs. Turning it on sells existing stored quantities at their saved book value during simulation, plus future arrivals/outputs; inventory and cash are mutually exclusive outcomes. Existing excess-stock targets remain available in Exports. Starting a maintain-stock recipe intentionally reserves its output and makes an all-on master mixed.

Old saves without the optional autosellDefault field retain their raw-product autosell and crafted-product storage defaults. The new preference and overrides survive saves and offline replay. Autosell settlement is shared by raw products and crafted materials and runs once per simulation tick, so manual sales, cargo deliveries and completed jobs cannot pay twice. Inventory search/filter selections survive background crafting job changes. `INVENTORY_VERIFICATION.json` contains the browser workflow and verification receipts.
