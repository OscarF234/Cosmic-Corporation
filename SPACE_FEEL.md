# Space scene game-feel pass

This pass changes presentation only. It does not modify the economy, product
catalogs, upgrade formulas, save schema, collection UI or product artwork.
No image generation is used.

## Components

- `src/cosmic/spaceMotion.js`: independent orbital bands, positions, camera-fit
  bounds and eased cargo trajectories. Earth stays at its original coordinates.
  Each visible star system reuses three spaced bands with periods of 13, 19 and
  25 minutes. This is stylized business-map motion, not astronomical simulation.
- `src/cosmic/SpaceScene.js`: moves planet sprites, their hit areas, labels and
  cargo endpoints together. Fit System frames the entire orbital envelope.
  Manual pan/zoom remains available; deliberately zooming in can crop the map.
  Upper-half labels sit above their planets to avoid crowding HQ. Phone maps
  omit secondary planet status labels; management details remain in the panel.
- `src/cosmic/spaceEffects.js`: persistent atmosphere/trail/particle graphics,
  fixed-size trail histories, pooled sparks, and one delivery ring at Earth.
  Existing cargo textures and planet art are reused. Visible ships are capped
  at 24 in Normal, 40 in High, 12 in Reduced; the simulation still handles every
  shipment. Ship sprites are recycled instead of destroyed on every arrival.
- `src/cosmic/deliveryFeedback.js`: accepts only positive real `delivery` events.
  A 100 ms collection window and 800 ms popup spacing combine frequent receipts
  without discarding any credited amount. Two reusable popup containers show
  the exact summed value and originating world(s). Popup size, bounce, sparks
  and Earth ring scale within bounds with the delivery value.
- `src/cosmic/spaceFeel.css`: restrained angular credit highlight around the
  existing balance readout. The existing UI's numeric cash interpolation is
  reused and triggered immediately on a credited delivery. Shared UI/style
  files are left untouched because another agent is modifying them.

Reduced effects preserve real income amounts and visible cargo while removing
trails, atmospheric motes, sparks, Earth rings and popup bounce/rise. No camera
shake or full-screen flashes are added. Effects are transient and never saved;
offline catch-up does not replay old shipment celebrations.

## Run and test

From the inner `IdleEmpire` project directory:

```powershell
npm.cmd run dev-nolog
```

1. Open `http://localhost:8080`. Earth stays fixed while the other planets drift
   slowly. Select moving planets directly or through the existing shortcuts.
2. Watch Venus's first shipment leave around 4 seconds. It arrives around 10
   seconds in a fresh game. Only the arrival awards cash: a mint popup shows
   the real shipment value and identifies Venus, and Earth's ring pulses.
3. Buy normal product/speed/transport upgrades. Higher-value actual arrivals
   strengthen feedback. Open additional planets to see concurrent shipments.
4. Pan/zoom, then use Fit System to restore the full orbital overview. Resize
   to a phone viewport and check planet selection and panel readability.
5. In Data / Settings select Reduced effects. Income stays readable while
   nonessential motion and particles disappear.
6. Reload a saved game with cargo in flight. Shipment values and arrival timing
   are preserved; historical deliveries do not replay as new cash effects.

Automated checks:

```powershell
node --test tests/cosmic-space-motion.test.js tests/cosmic-space-effects.test.js tests/cosmic-delivery-feedback.test.js tests/cosmic-simulation.test.js
node scripts/cosmic-space-build-check.mjs
```

The optional `scripts/cosmic-space-feel-check.mjs --effects --cash` requires an
isolated Chrome profile listening on port 9223 and Vite on 8080. It must never
connect to the player's browser profile. It uses real production/delivery events
and test-only upgrade fixtures to check animated counters, receipts, ship/particle
limits, reduced effects, moving selection and phone/tablet framing. Reports and
actual screenshots are written to `art/qa/space-feel/`.

When another agent is actively editing the app, `node scripts/cosmic-space-qa-server.mjs`
starts a separate Vite server on 8087 with watching/hot reload disabled. Set
`COSMIC_QA_BASE=http://localhost:8087` for the browser runner to keep a test run
from being interrupted by unrelated hot reloads. The normal server is untouched.

Visual review should use normal display size: trails and orbits are intentionally
subtle, while product art in management panels and paid income remain prominent.
