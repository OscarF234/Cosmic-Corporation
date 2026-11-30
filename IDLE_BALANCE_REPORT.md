# Idle-first economy candidate — 30 November 2026

> Historical comparison: the current balance and measured discovery timelines are in [DISCOVERY_PACING_REPORT.md](DISCOVERY_PACING_REPORT.md). That report supersedes the opening discounts and timings below.

This is a measured starting balance for human playtesting. All results below use the real `CosmicSimulation`, quotes, purchases, product collections, independent ship round trips, quests, research and prestige. No starting-money cheats or simulated purchase discounts are used.

## Latest opening adjustment — Verdara and Hearthwyn

Verdara's nine upgrades from Apple to Banana now cost $2 each: $18 total, covered by the $25 starting budget. This makes the first discovery reachable with one short hold, without waiting for shipping income. The simulation purchases those affordable levels immediately; the real hold button takes a short time to repeat the purchases. The product order, level-10 unlock and lifetime discovery rules remain intact.

After that first-discovery introduction, the first two industries receive a 50% Product Level cost discount through level 100, fading smoothly to normal costs at level 200. The existing minimum price applies after Banana. Their first and second Packaging & Shipping purchases cost 65% and 80% of the normal quotes. Hearthwyn's unlock price is $4,500 instead of $9,000. These parameters live together in `ECONOMY.earlyGame`; later planets' prices, manufacturing value, milestone rewards and shipping mechanics are unchanged. Existing saves receive the same quotes without resetting or repricing anything.

| Unboosted active opening | Previous candidate | Faster opening |
|---|---:|---:|
| First Verdara discovery | 1m 15s | First short hold; no income wait |
| Second Verdara discovery | 3m 45s | 1m 30s |
| Third Verdara discovery / level 50 | 9m 30s | 4m 30s |
| Unlock Hearthwyn | 14m 15s | 5m 45s |
| Unlock Silkora | 20m | 11m 15s |

The current opening run is recorded in `EARLY_GAME_SIMULATION.json`. The full-day tables and `IDLE_*.json` artifacts below retain the earlier candidate as a comparison baseline; their opening timings predate this adjustment. A stronger early corporation also brings subsequent unlocks forward, even though later industries' formulas are unchanged.

## Why the previous economy accelerated

Product revenue received both regular product growth and a separate cumulative ×1.5 discovery reward. Level costs omitted the separate reward and used a smaller milestone exponent than revenue. Every discovery therefore reduced future purchase time relative to income, while level upgrades also raised production. Later planets compounded that purchasing power. Rapid holds exposed this mismatch particularly quickly.

The first attempted retune still let an aggressive, unboosted strategy reach 28 planets in six hours. That exposed a purchasing-policy limit in the slower test bot, rather than a satisfactory economy. The final candidate adds a convex late-level effort curve and a gradual cost premium for more advanced industries. The same aggressive test now reaches 11 planets in six hours.

## Configuration and formulas

| Area | Active source | Candidate parameters |
|---|---|---|
| Values and recurring costs | `src/cosmic/economyConfig.js` | Base value .75; +.035 per ordinary level; effort `6 + 10 × (level / 50)^1.6`; industry cost premium `1.25^planetOrder`; discovery-interval cost pressure up to +25% |
| Regular discoveries | `economyConfig.js`, `progression.js` | Discovery j multiplies regular value by `1.55 + .02 × (j - 1)` |
| Extra discovery profit | Same files; per-product override supported | Separate ×1.5 per discovery; cumulative product of reached factors |
| Major milestones | `economyConfig.js` | Individual factors ×2, ×2.5, ×2, ×2.5, ×4, ×3, ×3, ×3, ×3 at levels 50, 100, 200, 500, 1000, 2000, 3500, 5000, 7500; industry offsets 0/10/20 |
| Production | `economyConfig.js` | Efficiency `.8 × (1 + .055 × (efficiency - 1))`; level production `1 + .22 × log2(1 + (level - 1) / 25)` |
| Packaging & Shipping | `src/cosmic/packaging.js` | Ten milestones; throughput factor `1 + .18 × tier`; capacity and speed factors `1 + .12 × tier`; existing efficiency targets and independent fleets, reaching 24 ships |
| Expansion | `economyConfig.js`, configurable world data in `data.js` | First expansion $9,000; subsequent cost growth ×80 and another ×2 per system; industry base value growth ×12 |
| Return investments | `economyConfig.js`, `campaign.js`, `quests.js` | Existing product-led prerequisites and return quests retained; no requirement to finish all 50 products |
| Offline progress | `economyConfig.js`, `save.js` | First 24 hours per absence, full economic rate, one-second transportation simulation |
| Boost inventory/effects/rewards | `src/cosmic/boosts.js` | Four deterministic, gameplay-earned consumables; explicit family and scope rules |
| Prestige | `economyConfig.js` | Commerce, 9 worlds, $1T delivered in the run; reward `floor((runEarned / 1T)^.25)`, minimum 1, maximum 30 per reset; +12% permanent value per charter |

The existing 50-product lists, discovery thresholds, production/transportation distinction, research ordering and two-card upgrade controls remain. The hold button still purchases individual levels at their exact current costs and stops when released or unaffordable.

Let `B` be the ordinary unit value, `R` regular discovery growth, `D` the separate discovery-profit stack, `M` reached major milestones, and `W` the industry's base value factor. New goods sell for:

`B × R × D × M × W × permanent/research/legacy value bonuses × active manufacturing-profit boost`

Recurring level cost uses `B × R × D × M × W`, the configured effort and industry premium, interval pressure, and research cost discounts. It does **not** charge more because a temporary boost or permanent charter improves profit. This removes the self-financing reward/cost mismatch while retaining permanent acceleration.

Every reached major milestone multiplies earlier milestones; these are not replacement totals. Discoveries and milestones are each included once. At level 1000, the first industry's cumulative major-milestone factor is ×100. The separate discovery factor remains independent of it and of regular product-value growth. No total-profit or combined-boost multiplier ceiling was added. Invalid configuration that exceeds floating-point representation is rejected instead of silently capped.

Packaging uses target efficiency/fleet levels, preserving higher paid legacy values. Its throughput, capacity and speed factors are calculated from the current milestone tier rather than repeatedly multiplied into saved stats. Existing cargo retains its manufactured value and arrival time.

## Saved boosts

Access **Settings → Boost inventory**. No management-bar, camera, artwork, sound, particle, screen-shake or animation redesign was made. The inventory uses the existing modal components.

| Boost | Rarity | Duration | Effect and scope |
|---|---|---|---|
| Market Rally | Common | 20 minutes | ×2 value of newly manufactured goods, global |
| Factory Overdrive | Uncommon | 15 minutes | ×3 production on one owned planet |
| Freight Window | Uncommon | 20 minutes | ×2 cargo capacity and ×1.25 speed on one owned planet; current legs keep their booked arrival time |
| Delivery Rush | Rare | 5 minutes | ×3 receipts from deliveries arriving during the active interval, global |

Compatible families combine. Within one family and economic effect, only the strongest applicable factor is used. Another copy of the same boost on the same target extends its duration; it does not square its strength. Planet boosts require an established target, and global boosts apply to current and newly established worlds.

Manufacturing profit is recorded in each lot once, so those valuable goods remain valuable after expiry. Delivery Rush is applied once at actual arrival and is not baked into stored cargo. A newly manufactured Market Rally lot delivered during Delivery Rush earns ×6 relative to the same ordinary lot. Production and freight improvements remain subject to the actual transportation bottleneck. Activation begins on the next whole simulation boundary when needed; delivery boosts exclude arrivals exactly at their expiry boundary.

One Market Rally is available initially, including in migrated saves. Predictable first-time discovery quests, expansion quests, selected research achievements, first-time major milestones, and prestige grant further inventory. Reward mappings are data, not UI logic. There are no random rolls, payments or wagering. Saved inventory never expires. Active boosts expire during offline time and end on prestige; unused inventory and lifetime reward claims survive. Rediscovering old milestones cannot farm the same first-time reward again.

## Simulation policies and measurements

The common introduction checks every 15 seconds for the first 20 minutes. The normal policy permits a bounded hold of up to 30 levels per decision. All offers pay real costs. A new product or milestone can be evaluated as an investment target, but levels are still purchased one at a time. Affordability, transport limits and expansion prerequisites are not bypassed.

| Policy | Behavior after introduction |
|---|---|
| Passive from a fresh save | Never purchases anything, including during the introduction |
| Idle after introduction | Makes no further purchases |
| Casual | A short visit every 30 minutes, with up to six purchase/hold decisions |
| Active | One investment decision per minute |
| Milestones | Same frequency, higher preference for nearby major milestones |
| Saved profit boosts | Active policy plus earned Market Rallies at useful moments |
| Compatible stacked boosts | Active policy plus profit, production, freight and timed delivery boosts |
| Aggressive sensitivity test | Decisions every 15 seconds, holds up to 200 levels, no prestige |

These policies approximate different attention levels; they do not add automation to the game. Their purchase frequencies are upper bounds and must not be mistaken for naturally required clicking rates. Casual gap percentiles also include the shared introduction.

### Expansion and prestige timelines

Times are minutes from a fresh game. Planet numbers include the starting production planet, not Earth headquarters.

| Policy | Planet 2 | Planet 3 | Planet 4 | Planet 7 | Planet 9 | First prestige |
|---|---:|---:|---:|---:|---:|---:|
| Active, no boosts | 14.25 | 20 | 38 | 123 | 268 | 269 |
| Milestones, no boosts | 15 | 29 | 51 | 127 | 256 | 257 |
| Casual, no boosts | 14.25 | 20 | 110 | 440 | 830 | 830 |
| Saved profit boosts | 6.5 | 11.25 | 17.5 | 89 | 211 | 212 |
| Compatible stacked boosts | 6.25 | 10.5 | 14.75 | 63 | 143 | 144 |
| Aggressive, no boosts/prestige | 14.25 | 20 | 33.25 | 81.25 | 152 | — |

The first unboosted discoveries arrive at 1.25, 3.75, 9.5, 14 and 18.25 minutes. First-industry milestones arrive at level 50 in 9.5 minutes, level 100 in 18.25 minutes, level 200 in 55 minutes, level 500 in 154 minutes, and level 1000 in 242 minutes under the active policy. Casual level 200 takes 110 minutes and level 500 takes 650 minutes. These are strategy-dependent, not time gates.

The active policy's median per-planet discovery gap is 4 minutes and its 90th percentile is 44 minutes across successive prestige runs. The casual policy's corresponding gaps are 30 and 150 minutes. Major milestones remain worthwhile: preferring them brings first prestige forward by 12 minutes without any boost use. Averaged across the full day, successful purchase decisions are 57.8 seconds apart for active play and 709.1 seconds apart for casual play; these mostly reflect visit policy rather than an enforced purchase cadence.

### Idle return and longer play

- Never purchasing from a fresh save still delivers about **$51.83K over 24 hours**, enough for **75 Product Levels** on return. Discoveries are investment-driven and do not unlock themselves while away.
- Playing the 20-minute introduction and then idling leaves three worlds producing about **$13.23K/s** at the final observed shipping window and **$1.11B** available after 24 hours. That can buy **200 additional levels** on the founding world, with other investment choices also available.
- Continuing normal active expansion without prestige reaches planets 10/11/12/13/14 at **388/512/707/883/1162 minutes**. Fourteen worlds are owned after 24 hours. The later unlock gaps expand to multiple hours; there are purchases and discoveries between those expansions.
- The aggressive no-prestige policy reaches 11 worlds after six hours. At the same six-hour checkpoint, normal no-prestige play has nine. This is a useful improvement over the rejected candidate's 28 worlds in six hours.
- In the no-prestige run, older worlds contribute **89%** of actual delivered income at six hours. Shares vary strongly by the latest product and milestone; new worlds start small and require development. In this policy, the founding industries can become particularly dominant at late milestones.
- Transportation bottlenecks appear in some newly established worlds and are relieved by logistics investments. The balanced late-game snapshots have few bottlenecks because the strategy buys packaging before maximizing production. Overdrive alone does not turn unsent stock into money.

### Active benefit and prestige comparison

The active policy earns about **5.11×** the casual policy's cumulative receipts across the first 24 hours, including their different prestige decisions. This comparison describes total receipts, not permanent advantage or an identical set of owned planets.

Stacked boosts bring first prestige forward from 269 to 144 minutes, a **46.5% reduction**. Across a full day with automatic resets, stacked boosts increase cumulative receipts by about **29%** over the unboosted active policy. Profit boosts alone advance first prestige by about **21%**; their full-day advantage is smaller because lifetime quest rewards are not farmable and subsequent runs receive fewer free boosts. Normal milestone-focused play remains competitive without boosts.

A separate policy prestiges **once**, then continues expanding. Its second nine-world run takes 186 minutes, versus 268 minutes initially. At 24 hours it owns **15 worlds**, versus **14** without prestige, and earns about **2.64×** the final delivered income. Its cumulative receipts are about **2.09×** the no-prestige run. Prestige is useful without requiring a reset at every opportunity.

Repeated automatic prestige is a charter-farming strategy, not a collection-maximizing strategy: the normal policy resets seven times in a day and records 108 lifetime products, versus 381 without resetting. Players who want to see later industries should continue a run after earning a useful permanent bonus. The first prestige's reset cost is real and should remain optional.

## Offline simulation and compatibility

The game saves a timestamp on autosave, tab hiding and page closing. Restore validates both the save and clock, replays the first 24 hours through the same production, independent ship states, loading, outward travel, delivery and return rules, then checkpoints the credited state before presenting the existing welcome-back report. Refreshing that checkpoint grants no duplicate income. Returning ships never collect or deliver a second time.

Replay segments its cached economic plan at boost starts and expirations. Delivery boosts are checked at actual arrival. Active duration also advances through any absence beyond the income cap, preventing long absences from preserving an expired boost. The report includes delivered units and boosts that finished. Replay avoids creating presentation events that would immediately be discarded; normal live delivery feedback is preserved.

Invalid timestamps are rejected before changing the current simulation. Backward clocks grant no offline time, retain a monotonic save-time anchor and show a notice for significant rollback. Large forward gaps cannot award more than the configured 24-hour replay. A local-only game cannot authenticate the device clock or stop a user editing their own save; this is a safeguard against invalid data and obvious accidental manipulation, not server-verified time.

Save envelope/progression/catalog versions and storage keys remain compatible. Existing money, owned planets, product levels, paid efficiency/fleet investments, lifetime discoveries, research, quest claims, stock and in-flight cargo are preserved. Saves without boost data receive a fresh inventory; already completed quests and milestones are marked claimed. Prestige resets run state and active boosts, while retaining lifetime collections, research, permanent quest benefits, charters, unused boosts and reward claims.

Already wealthy saves can continue purchasing rapidly, and old-price cargo can cause a temporary earnings burst. That is intentional preservation of earned progress. Fresh-save timings should be evaluated in a separate test profile, rather than deleting or repricing a player's accumulated wealth.

## Validation, limits and next tuning decisions

Automated tests cover exact hold costs and insufficient funds, packaging benefits applied once, independent shipping and conservation, actual discovery rewards, research/prestige, old-save migration, reward deduplication, scoped boost stacking, duration extension, expired-arrival boundaries, fractional activation, live/offline equality, rollback timestamps, and corrupt boost data. Full-catalog stress tests combine all worlds, maximum product levels, paid legacy bonuses and large permanent multipliers; economic values remain finite. Money and multiplier displays use scientific notation at cosmic scales rather than expanding into long or infinite labels. The saved-amount bound is representation protection, not a total-profit gameplay cap.

The worst-case benchmark replays a day with **30 planets and 720 ships** in about **11.6 seconds** on this development machine while other development work was running. Normal frame simulation is much smaller, but that extreme offline catch-up can still cause a noticeable load pause. Moving catch-up work off the main thread is a reasonable future improvement if players regularly reach that scale.

Browser regression checks cover 1920×1080, 1440×900, 1280×720 and smaller layouts, hold purchases, discovery feedback, logistics purchases, MAXED state, current-system framing and non-overlapping labels. The new inventory was also exercised at 1920×1080 and 1280×720. No management layout or camera scale changed for this task.

Final verification: **359 tests passed** and the production build passed. Vite retains its existing large-chunk warning. A separate browser save/return check used a controlled clock, verified the exact live-formula payout after ten minutes away, confirmed Delivery Rush expired, confirmed the credited state was saved before dismissal, and reloaded again to verify there was no second payout or duplicate summary.

Recommended playtest decisions:

1. Keep this candidate's **1.6 effort exponent and 1.25 industry premium** as the baseline. They remove the severe aggressive-play acceleration seen in the earlier candidate. If late products feel too slow, first try reducing the premium to 1.20 and rerun all strategies; changing every price obscures the cause.
2. The starter/first-quest boost chain can produce five worlds within 30 minutes for an optimizing player. If this undermines the intended opening, shorten Market Rally from 20 to 12–15 minutes before weakening permanent discovery rewards. That preserves the usefulness of saved boosts later.
3. Late expansion gaps reach several hours, and casual discovery gaps can reach 2.5 hours. Test whether the return purchase burst feels satisfying before increasing expansion growth further. Consider a 1.5 effort exponent if those sessions feel stalled.
4. Founding planets can dominate late income, while fresh advanced worlds initially contribute little. Monitor development of the newest two worlds during playtesting; adjust `valueGrowth` and the industry premium together if catch-up becomes discouraging. Preserve the existing rotating return quests and milestone offsets.
5. The first prestige is beneficial in the measured one-reset comparison. Repeated charter farming limits collection progress and approaches the per-reset reward ceiling. If that feels too repetitive, revise prestige reward growth/requirements after longer-run tests; do not make repeated resets a prerequisite for seeing the next collection.
6. Long holds still outperform sparse visits. The gap is materially smaller in reachable worlds after the retune, but no automated policy proves the game feels relaxing. Watch real 10–20 minute introductions, overnight returns and a second playthrough before treating these parameters as final.

## Reproduce

```powershell
node scripts/idle-economy.mjs 24 --out=IDLE_SIMULATIONS.json
node scripts/idle-economy.mjs 24 --profile=active --no-prestige --out=IDLE_CONTINUATION.json
node scripts/idle-economy.mjs 24 --profile=active --prestige-limit=1 --out=IDLE_PRESTIGE.json
node scripts/idle-economy.mjs 6 --profile=active --no-prestige --decision-seconds=15 --hold-limit=200 --out=IDLE_OPTIMIZED.json
npm test
npm run build-nolog
```

The JSON artifacts retain product/milestone/planet/prestige timelines, hourly delivered-income and older-world-share snapshots, transport bottleneck counts, boost activations, policy settings and purchase/discovery cadence. Simulations are balancing tools, not substitutes for human playtesting.
