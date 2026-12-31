# Fleet and planet dock tuning

This is a first balance pass, not a claim of final late-game balance. Existing
product prices, discovery thresholds, planet unlock costs and recipes are intact.

## Planet management

The bottom dock fits its overview, product, production/discovery progress and two
upgrade cards into the available width. On phones, the overview is a short header
above the product and a row of upgrades. Descriptions remain in Collection and on
the product-name tooltip. The long supply summary is now the Supplies button's
tooltip; the button opens planetary demands in Fleet.

Production & Packing improves the existing local production/packing milestones.
It grants no vessels. Purchase, manufacturing, assignment, ship upgrades and refits
are in **Fleet**. Earth uses one owned-planet selector instead of thirty buttons.

Layout: `src/cosmic/planetDock.css`, loaded after older presentation styles.

## Fixed investments

`interplanetaryConfig.js` contains the new balance parameters. New fleet prices
use the existing `researchInvestment` curve at a fixed reference product level.
They never scale with current cash, income, inventory or the selected planet.

- The first extra Courier costs **$1,000**. Subsequent purchases advance the
  reference by 50 levels **per hull type**. Buying a specialist does not raise
  the price of Couriers.
- Specialist reference levels: tanker 700, refrigerated 900, hauler 1000,
  curvature 1500. They remain purchasable with money; manufacturing trades
  components for a 75% cash discount.
- Ship upgrades use one level-investment unit at the hull's reference level
  (minimum 75), advancing by 100 reference levels per upgrade. Capacity/speed
  improvements and the level-50 limit remain unchanged.
- Equipment refits use reference levels 600–1250 and still require components.
- Logistics research now uses the same six-level investment budget as existing
  workshop research, instead of flat prices of a few hundred dollars.

Previously acquired ships, installed equipment, researched technologies and
in-flight cargo are preserved. A changed investment quote does not charge an
existing owner retrospectively.

## Roles and optional demands

- Tankers: 2.8× base hold; refrigerated freighters: 2.2×. Heavy haulers retain
  3.2× with slower turnaround. Role tests compare actual units per round trip.
- An unsuitable cargo hold retains 80% efficiency. Shielding removes a separate
  10% harsh-environment penalty; it no longer substitutes for refrigeration or
  sealed tanks. Refitting remains a useful alternative to a specialist hull.
- Four-hour demand cycles and five-minute reassignment cooldowns are unchanged.
- New requests use base quantity 24, with the existing planet/development factors,
  capped at 2,400 units. Bonuses are 20/30/40% for 60/90/120 minutes. The saved
  request is kept unchanged until its next cycle, including old larger requests
  and shorter rewards. Save validation still accepts legacy quantities.
- These contracts consume real inventory and pay no cash. They remain optional;
  compare the opportunity cost of ingredients with the receiving world's bonus.
  Requests may name resources that require later worlds/research.
- The eleven component recipes were reviewed as a connected supply chain; their
  12–180 second base batches, output quantities and ingredients are retained.
  Existing crafting speed research and the five-minute batch cap still apply.

## Repeatable checks

Run `node scripts/logistics-balance.mjs` for prices, role comparisons, logistics
research investments and an opening ten-minute value-upgrade simulation. The
sample starts with the ordinary starter ship, receives only real delivery income,
and neither reads nor writes player saves. It does not model optimal strategy or
prove balance across all thirty planets.

Focused tests:

```
node --test tests/cosmic-logistics-balance.test.js tests/cosmic-interplanetary.test.js tests/cosmic-reset-ui.test.js
```

In-game: open a planet, buy a level or packing upgrade, then open **Fleet →
Shipyard**, purchase a Courier and confirm its route in **Fleet & Routes**. Use
Settings' temporary progression test to inspect later stages and return to the
original save afterward. Test-mode changes do not overwrite the normal save.
