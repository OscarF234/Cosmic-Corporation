# UI clarity and separate discovery profit

The existing full-width management dock retains its overview, product and upgrade areas. Artwork files, art definitions and effect animations are unchanged. Camera framing and label placement are presentation-only changes.

## Main readouts

- Selected planet: one emphasized **Planet earnings** figure at 20–22px, calculated from actual completed-delivery receipts. Waiting-to-ship and in-transit inventory values appear below as two simple labelled amounts, never as earned funds. Extreme amounts use slightly smaller type and stay on one line.
- Product: original artwork in a dedicated 180–210px column, 24–27px names, 21–23px sell values and 13px descriptions. Names wrap at word boundaries; sell values stay together. The sell-value tooltip distinguishes the extra discovery-profit stack from regular value growth and milestone bonuses.
- Discovery: a wide 12px gold progress bar, current/required level, visible percentage, explicit next **extra profit** reward, and a 32px silhouette preview made from the next product's existing artwork. Missing illustrations are labelled pending rather than replaced with generated substitutes.
- Production: an 8px cyan meter, retaining the existing smooth interpolation and completion feedback. It is visually distinct from the gold discovery bar.
- Dock: the existing 280–300px desktop height and camera viewport are retained. Horizontal order is planet information, large art, product details/progression, then two balanced upgrade cards. Smaller screens retain the existing scrolling dock.
- HUD: funds, actual global delivery income, objective text/percentage and Settings/Research targets follow a restrained type hierarchy. Responsive placement prevents quest/actions overlap. Primary money readouts retain cents, use five significant digits for compact amounts, and scientific notation at extreme scales; cash tooltips retain the detailed amount.

`uiClarity.css` contains the scoped hierarchy/responsive overrides. The underlying layout styles remain intact. Funds and income reuse `UIFeel` number interpolation; its balance formatter is optional so the existing balance animation and default callers keep working.

## Two upgrade choices

**Product Level** purchases one correctly priced level per click. Holding waits 300ms, repeats initially every 160ms, then accelerates over 1.8 seconds to a capped 70ms interval (about fourteen levels/second). Every purchase gets a fresh quote and checks funds. Release, leaving the button, loss of focus, insufficient funds, hidden tabs, opening a modal or switching planets stops the hold. No catch-up spending occurs after a stalled tab. Existing number/discovery effects remain; rapid level feedback is capped to one burst per 100ms. Bulk controls are removed from the dock; historical simulation APIs remain available for save/tool compatibility.

**Packaging & Shipping** has ten individually purchased milestones, configured in `packaging.js`. Its efficiency targets are 4, 7, 11, 16, 22, 29, 36, 43, 50, 50; fleet targets are 2, 3, 4, 5, 6, 8, 10, 13, 17, 24. These raise existing paid levels to a target, rather than adding another copy. Every milestone also derives a capacity factor and speed factor of `1 + 0.12 × milestone`. These factors apply once in `transport()`, alongside research and preserved legacy bonuses. Sale-value/discovery multipliers are unaffected.

The milestone cost is `ceil(150 × 4^currentMilestone × worldValueFactor)` plus the existing costs of only the efficiency levels and ships actually added. The card quotes actual production/minute, ship count, capacity/ship and rounded simulation travel seconds before/after. At milestone 10 its button is disabled and reads MAXED. Existing quests still receive fleet/efficiency progression and grant their intended rewards.

New worlds store `packaging: 0`. Saves lacking that optional field behave as milestone zero, preserving their paid efficiency, fleet, research, cargo and inventory without repricing. Loading never buys or reapplies a milestone. Saved milestone levels reconstruct logistics factors, offline ticks use the same transport calculation, and prestige resets logistics through the existing new-world initializer. In-flight arrivals and cargo values remain unchanged by a purchase.

## System framing and labels

The map shows the selected planet's star system, with Earth as the existing headquarters/uplink. Selecting a planet in another system reframes that system. Presentation orbital bands restart per system instead of fitting thirty expanding rings into one camera. Actual route distances, travel times, cargo, unlock requirements and all economic data remain unchanged.

Camera fitting uses the current system's planet positions, a readable minimum zoom, HUD clearance and enough space above the dock for the selected planet. Unlocking other systems does not shrink the current view. Pan and zoom remain available.

Labels use consistent 14–15px screen-space type, independent of zoom. Placement avoids other labels, planet bodies and the HUD. Selected planets and Earth have priority; crowded lower-priority labels hide when no nearby placement is free.

## Additional discovery multiplier

This reward is **separate from regular product-value multipliers**. Configure the default in `ECONOMY.discoveryProfit.factor` (currently **1.5**). A product definition can override `profitMultiplier`, for example `2.5`. The first product starts at ×1; each subsequent reached product contributes its factor exactly once:

`discoveryProfitMultiplier = product[1].profitMultiplier × … × product[current].profitMultiplier`.

Three default discoveries produce an independent ×3.375 revenue factor. This multiplies the existing regular product sale calculation; it does not replace regular discovery growth or level milestones. Level-upgrade prices continue to use the existing base-product cost formula, so earning the extra reward does not also charge it back through higher upgrade prices.

`unitValueAtLevel` exposes the raw base-unit value and regular product-value calculation. `simulation.product()` exposes `baseProductValue`, `saleBeforeDiscoveryProfit`, `discoveryProfitMultiplier`, `milestoneMultiplier`, and the final `price`. The final price includes the extra factor once. Manufacturing records that final price into stock; shipping delivers the recorded cargo value without multiplying it again.

## Truthful unlock feedback

The next-product label states **NEXT PRODUCT — ×1.5 EXTRA PROFIT** using that product's configured factor. Bulk discoveries report the product of the factors actually crossed.

The unlock announcement shows the new name, extra multiplier gained, before/after sale values, and a **same-throughput estimate** of revenue. `simulation.discoveryReward()` constructs both sides using the same production rate, shipping capacity and permanent bonuses. It separately records milestone and extra-profit gains. The estimate is explicitly labelled and never used for the dock's actual earnings figure. Old-price cargo may still be arriving while newly manufactured products begin earning more.

## Save and prestige behavior

No new save ledger or schema reset is required. The extra stack is derived from the current run's saved product level and catalog progression data. Existing ownership, cash, stock/cargo manufacture values, discoveries and quests remain intact. Current saves receive the appropriate bonus for newly produced goods at their saved progression level; already-manufactured inventory keeps its exact stored value.

Prestige resets product levels and therefore the run's extra multiplier. Rediscovering products restores the corresponding factors through the same level calculation. Lifetime records remain separate, and rediscoveries do not count as new lifetime discoveries or farm new quest rewards.

## Verification

Automated checks cover independent factors, per-product overrides, multiplicative stacking, multi-discovery purchases, milestone integration, exactly-once cargo values, fixed-assumption reward comparisons, current-save restoration, offline/live equality, prestige rediscovery, precision formatting and actual-versus-estimated UI figures.

`scripts/cosmic-clarity-check.mjs` uses a dedicated QA browser and isolated origin to inspect 1920×1080, 1440×900, 1280×720, 1024×768 and 390×844. It checks dock proportions, column widths, HUD non-overlap, slim bar sizes, real-art silhouettes, discovery feedback, next-target updates, actual income staying zero before delivery, long product names and large-value formatting. With all thirty planets owned it checks three systems at fit, minimum and close zoom in both fullscreen and a desktop window: only the current system renders, labels do not overlap, selected planets fit above the dock, and camera actions do not mutate the simulation. Screenshots are saved to a temporary QA directory rather than modifying artwork.
