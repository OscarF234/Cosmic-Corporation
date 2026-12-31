# Rendering and save performance pass

The economy, production formulas, transport timestamps and save format are
unchanged. Presentation speed is independent of simulation time.

## What changed

- **Balanced** is now the default: 30 rendered FPS at native CSS resolution.
  Previously the game rendered at 2× width and height with no frame-rate limit.
- Settings → Rendering offers **Power saver (20 FPS)**, **Balanced (30 FPS)** and
  **High quality (60 FPS)**. Resolution budgets also cap oversized/4K displays.
  Existing art and sharp HTML text remain in use at every setting.
- The starfield/nebula and orbital tracks are cached textures, rather than
  hundreds of Graphics shapes replayed every frame. Planets still orbit.
- Orange exhaust uses one small glow texture and a bounded reusable sprite pool
  instead of three Graphics strokes for every historical trail point. The live
  flame and fading trail remain visible; sprites are reused and hidden when idle.
- Removed repeated text/texture generation for invisible planet income labels.
- Reuse the live reduced-motion media query instead of allocating one for each
  star, particle and trail segment.
- Routine management UI calculations run once per simulation second. Purchases
  and selection changes still refresh immediately. Packing rows are reused;
  production readouts avoid repeated rate calculations and identical text writes.
  Production sparks are aggregated to a maximum of about five bursts per second.
- Purchase saves batch over a maximum two-second window. Regular autosave runs
  every ten seconds, with immediate checkpoints on visibility changes/pagehide.
  Import, reset, offline-credit and test-mode checkpoints still persist directly.
  Removed the duplicate background-save interval.

## Measurements

Six-second Chromium DevTools samples through Playwright MCP, 1920×945 CSS viewport:

| Scenario | Before: main-thread task time | After: main-thread task time |
| --- | ---: | ---: |
| Starter corporation | 4.76 s | 0.65 s |
| 16-planet test milestone, first sample | 5.82 s | 2.13 s |

A later warmed 16-planet sample used 0.85 s of main-thread task time over six
seconds. These are browser task durations, **not total machine CPU/GPU/power
measurements**. Shader startup, hardware and other programs affect the results.

The starter scene's backing buffer fell from 3840×1338 to 1920×669, a 75% reduction
in pixels. An instrumented WebGL clear counter verified approximately 20/30/60
rendered FPS for the three modes while retaining the same CSS viewport dimensions.

## Validation

- Full test suite: 514 passing tests, including save recovery, offline/live
  equivalence, map navigation, fleet transport and production.
- Added coverage for render budgets, bounded/pooling trail behavior, live motion
  preference reuse and batching 1,000 save requests into one latest-state write.
- In an isolated browser save, a purchase persisted after the batching deadline;
  a second purchase followed by an immediate reload persisted via pagehide.
- Production build passed. Inspected actual Balanced-mode gameplay screenshot;
  product art, planet selection, orbit paths and the dock remain present.

Tuning lives in `src/cosmic/performance.js`; exhaust pooling is in
`src/cosmic/cargoTrails.js`. Screenshots/profiling outputs are under
`art/qa/interplanetary/performance-*`.
