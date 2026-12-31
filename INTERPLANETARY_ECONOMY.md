# Interplanetary economy milestone

Checkpoint: `checkpoint/interplanetary-economy-20261229` points to the original
`691f4ba` commit. No existing work was reset or discarded.

## What is playable

- A canonical global fleet replaces automatically granted per-planet fleets.
  New games receive one starter courier. Establishing another planet or buying
  packaging does not grant a ship. Historical ships and their in-flight cargo
  migrate into the fleet; old distant export assignments retain a route permit.
- Five vessel types can be bought with cash. Four specialized types can also be
  manufactured with components plus 25% of their cash price. Ships have individual
  levels, equipment, finite capacity, allocations and five-minute reassignment
  cooldowns. A vessel has exactly one assignment.
- Export routes carry existing production to Earth. Supply routes carry a chosen
  requested resource from Earth inventory, or raw goods directly from their
  producing planet. Both perform automatic round trips. A fixed-resource supply
  assignment waits when fulfilled, out of stock, or not currently requested.
- Every existing planet has a specialization and authored environmental profile.
  Cargo compatibility affects handling capacity. Water supply needs sealed tanks;
  new routes involving world order 15 or later require curvature equipment.
  Other unsuitable holds retain 80% capacity, rather than stopping progression.
- Deterministic optional demands rotate every four elapsed hours, including offline
  time. A saved seed, cycle and request snapshot prevent reload rerolls. The next
  request is forecast, with quantities scaling with development. Fulfillment grants
  15–30% production or handling capacity for 15–30 minutes. Missing it has no
  production penalty. Reservations account for cargo already inbound.
- Eleven interconnected supply/component recipes and twelve research nodes extend
  agriculture, logistics, industrial manufacturing, materials and propulsion.
  All eleven new products have generated transparent PNG illustrations, shared by
  inventory, crafting, research costs, demands and refits.
- Existing corporate **CURVATURE PROPULSION** retains its freight capability.
  Workshop **Curvature Freight Integration** is an alternative component-based
  path; existing corporate research never has to be repurchased.

## Using it

Run `npm.cmd run dev-nolog` and open the URL printed by Vite.

1. Select **Fleet → Shipyard** and purchase a courier or specialized ship.
2. In **Fleet & Routes**, select that vessel, choose source, destination and cargo
   policy, inspect capacity/travel/handling, then **Confirm assignment**.
3. Reassign travelling vessels with **Queue assignment**. They finish their current
   delivery and return to the original dock before switching. Any remaining
   cooldown is spent docked without loading another old shipment. Replace or cancel
   the queued change at any time; a new five-minute cooldown starts when it takes
   effect. Queues survive saving and offline progress. **Release after round trip**
   works the same way, returning the vessel to the unassigned fleet. Parking remains
   available when no change is queued.
4. Open **Planetary Demands**, or the environmental summary in the planet panel.
   **Plan supply route** prepares a compatible ship's form for review, including
   travelling ships without another queued change; it
   does not spend resources or assign without confirmation.
5. Select or split the producer's raw output as needed. For crafted resources,
   research the recipe, store its ingredients, craft it, then ship from Earth.
6. Watch cyan supply routes versus mint export routes. Demand deliveries grant
   bonuses; cash feedback remains tied to actual sales/deliveries at Earth.

New requests do not automatically switch resource types. Standing routes resume
when their chosen resource is requested again. You can change them deliberately.

## Files and tuning

- `src/cosmic/interplanetaryConfig.js`: vessel prices, speed/capacity multipliers,
  gear costs, 300-second cooldown, 14,400-second cycles, demand limits and bonuses.
- `src/cosmic/planetaryProfiles.js`: each department-world's environmental condition,
  cargo class, recurring resource mix and challenge.
- `src/cosmic/logisticsRecipes.js`: recipe inputs/outputs/times and research graph.
- `src/cosmic/interplanetary.js`: aggregate fleet lifecycle, resource reservations,
  fulfillment and transport calculations. This is independent of rendering.
- `src/cosmic/interplanetarySave.js`: new-state validation; missing logistics state
  migrates from legacy ships. Existing IDs, inventory book values and cash survive.
- `src/cosmic/fleetUI.js` and `fleet.css`: fleet, shipyard, allocation and demand UI.
- `src/cosmic/SpaceScene.js`: moving endpoints and route/ship effects only.
- `art/crafted-logistics-v2.json`: generated sources, prompts and runtime paths.
  `python scripts/prepare-product-art.py art/crafted-logistics-v2.json` repeats the
  existing transparent-crop/512px normalization, without generating new images.

`planet.ships` remains a compatibility view of the same canonical vessels for
existing reporting and historical saves. It is never a second fleet. Save
validation rejects duplicated vessel IDs and mismatched compatibility views.

Production and shipment book values remain separate from cash. Supplies consume
real inventory/stock and pay no revenue. Expired requests return cargo to central
inventory at book value. If inventory cannot accept it, the vessel retains it;
there is no silent deletion. Direct raw supply departures/deliveries count toward
physical shipping statistics, without duplicating cash or central inventory.

## Verification and limits

Final automated result: **495 tests passed**, production build passed, and
`git diff --check` was clean. A numerical stress sample replayed 600 seconds
across 30 producing worlds and 400 allocated ships in approximately 434 ms on
this machine; this is not a full-day or browser-framerate benchmark.

- `npm.cmd test` runs the full regression suite.
- `node --test tests/cosmic-interplanetary.test.js` exercises the new simulation,
  migration, cooldowns, compatibility, crafting, resource conservation and exact
  online/offline replay. Existing UI handler tests also exercise fleet purchases,
  allocation confirmation and parking.
- `node scripts/cosmic-space-build-check.mjs` checks a production build without
  overwriting `dist` or another agent's output.
- `art/qa/interplanetary/components-160-64.png` compares all eleven illustrations
  at management-preview and small-icon sizes. Alpha/padding were checked.
- Optional isolated visual fixture: start Vite on port **5587**, then visit
  `/art/qa/interplanetary/playable.html`. That page deliberately reseeds a disposable
  developed corporation on that port only, without touching the normal origin's
  save. It loads the actual game and UI, not a static mockup.

Live browser inspection was interrupted by the user's Escape key before the game
fixture loaded. Desktop/mobile clipping and the in-game appearance of the new
route effects therefore still need visual review. The illustration contact sheet
was inspected separately; it is not proof of the live UI layout.

Route distance remains an abstract economic distance, independent of orbit motion.
There is no fuel operating expense, physical warehouse delivery system, automatic
resource-policy switching, or new galaxy implementation in this milestone. Long
campaign balance and maximum-fleet offline catch-up still warrant playtesting.

The next useful step is visual review and pacing adjustment of this integrated
loop, followed by optional demand-aware resource switching and additional
planet-specific equipment. Existing products, levels, unlocks and upgrade formulas
were retained; packaging's free fleet grants were intentionally removed.
