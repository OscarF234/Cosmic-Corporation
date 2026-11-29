# Space scene game-feel pass

The visual pass preserves product catalogs, base production/cost tuning, the save
schema, collection UI and product artwork. The subsequent compact-UI update
turns existing special milestone bonuses into automatic discovery rewards.
No image generation is used.

## Components

- `src/cosmic/spaceMotion.js`: independent orbital bands, positions, camera-fit
  bounds and eased cargo trajectories. Earth stays at its original coordinates.
  Each visible star system reuses three spaced bands with periods of 5, 8 and
  11 minutes. This is stylized business-map motion, not astronomical simulation.
- `src/cosmic/SpaceScene.js`: moves planet sprites, their hit areas, labels and
  cargo endpoints together. Fit System frames the entire orbital envelope.
  Manual pan/zoom remains available; deliberately zooming in can crop the map.
  Upper-half labels sit above their planets to avoid crowding HQ. Phone maps
  omit secondary planet status labels; management details remain in the panel.
- `src/cosmic/spaceEffects.js`: persistent atmosphere/trail/particle graphics,
  fixed-size trail histories, pooled sparks, and one delivery ring at Earth.
  Cargo has a bright orange exhaust plus a fading three-layer path. Delivery sparks
  originate outside Earth's surface, and its expanding ring lasts 1.3 seconds.
  Existing cargo textures and planet art are reused. Visible ships are capped
  at 24 in Normal, 40 in High, 12 in Reduced; the simulation still handles every
  shipment. Ship sprites are recycled instead of destroyed on every arrival.
- `src/cosmic/deliveryFeedback.js`: accepts only positive real `delivery` events.
  A 100 ms collection window and 800 ms popup spacing combine frequent receipts
  without discarding any credited amount. Receipts queue while both labels are
  busy. Two reusable popup containers show
  the exact summed value without a subtitle. Popup size, bounce, sparks
  and Earth ring scale within bounds with the delivery value. Larger amounts
  appear above HQ for 2.1 seconds, away from nearby planets' arrival paths.
- `src/cosmic/spaceFeel.css`: restrained angular credit highlight around the
  existing balance readout. The existing UI's numeric cash interpolation is
  reused and triggered immediately on a credited delivery. Shared UI/style
  files are left untouched because another agent is modifying them.

Reduced effects preserve real income amounts and visible cargo while removing
trails, atmospheric motes, sparks, Earth rings and popup bounce/rise. No camera
shake is used in Reduced mode. Full-screen flashes are never used. Effects are transient and never saved;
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
   the real shipment value, and Earth's ring pulses.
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

Use Normal or High in Data / Settings to see exhaust, particles and delivery
rings. Reduced deliberately suppresses them; this pass preserves that preference.
Visual review should use normal display size. Orbits are calm but noticeable,
while product art in management panels and paid income remain prominent.

## Validation of the visibility adjustment

The 32 targeted motion/effects/receipt/simulation tests pass, and the production
build compiles. Browser QA exercised actual deliveries, moving planet selection,
bounded particles/ships, Reduced effects, receipt conservation and 42 orbital
framing samples across desktop, phone and tablet sizes with no runtime errors.
The normal-size cargo and delivery screenshots were visually inspected; the
receipt was moved above HQ after its first placement overlapped nearby Venus.
These are stronger presentation effects, not a claim that the entire game is
finished or visually polished.

## Comprehensive feedback update

- Earth receipts are rate-limited to one pulse per 750 ms. Concurrent deliveries
  reinforce one pending pulse rather than restarting the ring every frame. Every
  positive receipt remains in the exact-value accumulator. A transient increase
  in Earth's atmosphere accompanies its mint ring; no white planet flash occurs.
- `src/cosmic/uiFeel.js` owns replaceable button/stat animations, pooled UI sparks
  and one requestAnimationFrame loop for numeric feedback. Cash and stat numbers
  retarget from their currently displayed values. Actual funds, costs, purchase
  eligibility and production calculations never wait for these animations.
- Product value, speed, cargo and engine upgrades use mint, cyan, amber and violet
  accents respectively. Presses last 160 ms; stat highlights last 360 ms. Rapid
  held/bulk upgrades coalesce effects within 90 ms instead of stacking tweens.
- New products reveal the existing illustration with anticipation, bounce, glow,
  matching particles, a named announcement and department/progress highlights.
  Their camera-only shake lasts 150 ms with at most 2 CSS pixels of displacement.
- Newly established planets have a larger rim burst, 1.6-second moving shockwave,
  scale reveal and a 3.4-second named announcement. Their camera shake lasts
  300 ms with at most 5 CSS pixels of displacement. Both shakes fall off smoothly.
  Dragging cancels shakes, and HTML controls never move with the camera.
- `UnlockTracker` is seeded from saved discoveries and owned planets. Selecting,
  restoring or replaying an already-known unlock does not replay its celebration.
  A bulk purchase announces its newest product rather than queuing every item.
- Existing synthesized cues are reused; no sound/image assets were generated.
  New star-system celebrations are reserved for a later implementation.

### Adjust settings and tuning

In **Data / Settings**:

- **Effects intensity**: Reduced suppresses nonessential motion, glow effects,
  particles and shake while retaining essential amounts/announcements.
- **Particles**: Off / Reduced / Normal / High. This is independent of the shake
  switch. World bursts are capped at 0 / 16 / 48 / 96 particles; the UI pool is
  capped at 24. Up to three unlock shockwaves and two cash popups can coexist.
- **Screen shake**: uncheck to disable it completely without disabling other FX.
- **Follow system** uses the OS/browser reduced-motion preference. Active animations
  are cancelled when that preference switches to Reduced. Explicit **Normal** or
  **High** enables effects even if the OS requests Reduced; this is the player's
  override. **Enable effects** selects Normal with Normal particles in one click.
  Reduced pauses orbits; actual cargo still follows the simulation and earns cash.
- Sound volume and Mute retain their existing behavior.

Presentation settings live in `cosmic-presentation`, separate from game saves.
Older preferences and corporation saves remain compatible.

Edit **`src/cosmic/feelTuning.js`** for reusable timing and intensity controls:

| Setting | Purpose | Default |
| --- | --- | --- |
| `FEEL.delivery.pulseGap` | Minimum Earth pulse interval | 750 ms |
| `FEEL.delivery.ring` | Earth ring lifetime | 1300 ms |
| `FEEL.delivery.popup`, `fade`, `rise` | Cash label lifetime/fade/rise | 2100 ms / 600 ms / 32 px |
| `FEEL.upgrade.press`, `highlight`, `numbers` | Purchase and numeric durations | 160 / 360 / 220 ms |
| `FEEL.product.reveal`, `announcement`, `particles` | Product celebration | 560 ms / 2800 ms / 18 |
| `FEEL.planet.reveal`, `announcement`, `particles` | Planet celebration | 700 ms / 3400 ms / 34 |
| `FEEL.product.shake`, `displacement` | Product shake duration/maximum distance | 150 ms / 2 CSS px |
| `FEEL.planet.shake`, `displacement` | Planet shake duration/maximum distance | 300 ms / 5 CSS px |
| `FEEL.particles` | World particle budgets by mode | 16 / 48 / 96 |
| `FEEL.colors` | Upgrade accent colors and orange exhaust | mint/cyan/amber/violet |

`spaceEffects.js` contains atmosphere, trail and shockwave drawing; `uiFeel.js`
contains easing/scale keyframes and the smaller UI particle budget. `spaceFeel.css`
contains the cash frame highlight and angular button hover/active styling.
Keep cash popup spacing and two-label lifetime in mind if changing durations.

### Test the new feedback

1. In Normal mode, wait for an actual delivery: orange cargo exhaust, mint Earth
   pulse/glow and a rising cyan cash amount with no subtitle. Check the balance.
2. Purchase each available upgrade; compare the stat before/after and hold a button
   or select x10/Max. Feedback must stay brief and values must settle accurately.
3. Cross a product threshold (for example Fresh Picks Lv 10). The product artwork,
   notice, progress and world ring animate once. Switching departments must not
   replay the discovery.
4. Complete a world's existing preparations and establish it. Look for its larger
   shockwave/announcement and stronger, short camera shake.
5. Disable Screen shake, then Particles. Repeat purchases/unlocks. Reduced mode
   should retain readable information while removing nonessential motion.
6. Save/reload. Existing planets/products stay quiet; in-flight shipments still
   arrive once and only real deliveries credit money.

The full test suite passed **294/294** during this pass. Browser QA exercised real
purchase handlers for Banana and Mars, rapid upgrades, persisted effect settings,
and moving-planet/delivery behavior. Normal-size product/planet screenshots were
visually inspected. No claim is made that the game's entire art/UI is final.

Optional isolated-browser runners (run sequentially, never against a player profile):

```powershell
$env:COSMIC_QA_BASE='http://localhost:8087'
node scripts/cosmic-juice-check.mjs
node scripts/cosmic-space-feel-check.mjs --effects --cash
```

Screenshots/reports are under `art/qa/juice/` and `art/qa/space-feel/`. These checks
use test-only funds/prerequisites but execute real purchases and shipment events;
they never alter economy formulas or the player's save. Production compilation
is checked with `node scripts/cosmic-space-build-check.mjs` without writing shared
`dist` output.

Planet headers and map labels now show only planet names. The four production/
shipping metrics are always visible in the summary table, without an accordion.
The explanatory paragraph under engine upgrades and hidden potential text were
removed. Every purchased value/speed/cargo/engine/breakthrough/research upgrade
requests a visible button-centered spark burst; rapid purchases reuse the oldest
sparks when the pool is full.


## Compact HUD and automatic discovery rewards

- The header band, brand/descriptive text and Sol heading are gone. Two small
  left-side boxes show funds and actual delivered rate. Settings and Research
  sit at the upper right. The map gets the full desktop height; phone layout
  retains a readable map above the scrollable planet panel.
- The selected department has a miniature manufacturing bar beneath its product
  information. `ProductionMeter` reads transient, per-department manufactured-unit
  totals from the simulation. Only recorded unit completions emit capped sparks;
  opening a panel, reloading and long offline catch-up do not replay completions.
  The bar anticipates the next one-second simulation tick without awarding goods.
- The separate special-upgrade card is removed. Existing milestone multipliers
  apply automatically when their associated products are discovered, with no
  additional purchase. Next discovery shows the upcoming unit-value multiplier.
  Stock and cargo retain their recorded values; bonuses affect new production.
- Paid historical milestone tiers remain valid. Older unclaimed tiers take effect
  through their already-discovered products without mutating a loaded save's
  fields, spending funds or replaying celebrations. Bulk and single upgrade costs
  remain consistent across the automatic bonus threshold.
- `tests/cosmic-auto-bonuses.test.js` covers these transitions and save behavior.
  The full suite passes 299 tests. Browser QA checks full-height map layout,
  nonoverlapping phone HUD controls, actual production-meter movement/particles,
  an automatic Pineapple bonus, and the absence of the old header/Sol/purchase card.
  Normal-size desktop/phone screenshots were inspected after fixing a stylesheet
  ordering conflict that initially collapsed the map into the old header row.


## Map header cleanup and live goal progress

Planet shortcut buttons, the automatic-exports caption and all three camera
buttons are removed. Wheel zoom and drag still work. Settings/Research now sit
inside the map's upper-right corner; the sidebar no longer reserves header space.
The former bottom goal is between the left-side funds boxes and those buttons.

`goalProgress.js` reads current department/fleet levels or available funds for
the active objective. Its percentage is clamped to 0?100%. The existing UI spark
pool emits from the fill tip whenever that same goal advances; repeated refreshes,
initial loading, changing goals and decreasing funds do not create false progress
bursts. The goal remains clickable and keyboard accessible. Particles still obey
presentation preferences. No simulation or economy code changes in this cleanup.

Targeted goal/UI/receipt tests and the production build pass. Browser QA checks
the removed controls, raised sidebar, map-local button placement and real goal
progress from 4% to 44% after a purchased upgrade. Desktop/phone screenshots were
visually inspected; phone receipts were moved below the new header controls.

## Unified map and bottom management dock

The Sol/Asterion switch is removed. All discovered planets use one map and six
distinct orbit bands through the existing `mapProgression.js` helpers. Discovery
and research requirements still apply. Cargo and unlock effects no longer filter
by the old system page. Camera bounds grow with discoveries and reset correctly.

The full-width map now sits above a 232px desktop management dock. Planet stats
and department tabs, product/progress, upgrades and transport are grouped across
the dock. Phone controls remain readable in a scrollable bottom panel. Layout
rules live in `spaceFeel.css`; product collection rendering is unchanged.

Value, production, cargo and engine upgrades now share a single row of narrow,
full-height cards once revealed. Engine speed is no longer in an accordion.
Purchase buttons, product discovery and department tabs align at the dock's
bottom edge. The existing transport/engine unlock conditions are unchanged;
phones use two card columns in the scrollable dock.

Shakes are camera-only: every ten purchased upgrade levels use 180ms / 4px,
departments 240ms / 6px, and planets 320ms / 9px, with smooth falloff.
`UpgradeShakeMeter` counts actual upgrade events across categories, preserves
the remainder of bulk purchases, and emits at most one shake per event batch.
Product discoveries retain their other celebrations without an independent
shake. The visual counter resets on load/import/prestige and does not alter saves.
`FEEL.upgrade.shakeEvery` in `feelTuning.js` controls the ten-level threshold.
The strongest unlock wins within each event
batch, and smaller unlocks cannot interrupt a larger ongoing shake. Department
ownership is tracked alongside products and planets to avoid replay on reload
or repeated events. Reduced motion and Settings > Screen shake remain respected.

The 310-test suite and production build pass. Isolated browser QA covers desktop
and phone layout, upgrades, particles, native selection on both the outer map
and Earth, and all seven discovered worlds fitting the same map. It validates
the fixture save before inspecting the outer frontier. Screenshots are under
`art/qa/juice/`, including `unified-map-bottom-dock.png`.
