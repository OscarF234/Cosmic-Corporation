# Cosmic Corporation / IdleEmpire

A playable Phaser 4 + JavaScript + Vite planetary incremental game. The active
entry is now `src/cosmic/main.js`; the previous factory/network implementation
is archived in the repository and is not part of normal gameplay.

## Run and verify

```sh
npm install
npm run dev-nolog
npm test
npm run build-nolog
```

Open http://localhost:8080. On Windows use `npm.cmd` if PowerShell blocks npm.ps1.

## What is playable

- Earth headquarters; Venus starts with Fresh Picks producing automatically.
- Three home-system production worlds and three gated interstellar worlds.
- Three departments per world, drawn from all seven existing departments.
- All **350 existing named products**, descriptions and discovery thresholds.
- Independent product-value and production-speed levels; a shared cargo upgrade
  per planet. x1, x10, x100, Max and accelerating press-and-hold purchases.
- Actual stock lots, automatic cargo batches, delayed delivery and real cash.
- Ten branching technologies; **CURVATURE PROPULSION** opens Asterion Reach
  without resetting the corporation.
- Optional galaxy-prestige framework with a review screen, permanent charters,
  retained research/discoveries and two alternating visual environments.
- Pan/zoom, selection, product collection, unlock reveals, delivery feedback,
  synthesized sound prototypes, mute/volume and Reduced/Normal/High effects.
- New save format, file import/export, capped eight-hour offline progression.

## Quick playtest

1. Start fresh. Funds are $25. Production and departure must not add money.
   The first 2.8-unit apple cargo leaves at 4 s and pays $14 at 10 s.
2. Select Venus. Buy Product value four times to reach level 5 and reveal Banana.
   Compare unit value and potential exports with the slower rolling receipts.
3. Buy Production speed and Cargo fleet. High production can accumulate stock;
   transport increases shipment capacity and eventually shortens departures.
4. Open Golden Crust for $140. Department production continues while another
   planet is selected. Mars costs $800; Europa costs $12,000.
5. Switch purchasing amounts; hold an affordable button; release or switch panels
   and confirm purchases stop. Bulk quotes are all-or-nothing; Max is affordable.
6. Open Research. Test prerequisites, purchased states and permanent bonuses.
   Curvature requires three worlds, Orbital Infrastructure, Catalog Intelligence
   and $250,000. It opens the second system without losing existing progress.
7. Reload with cargo in flight. It should arrive once. Export, then import the
   file via Data / Settings and confirm progress. Try an invalid file: it must
   be rejected. Old IdleEmpire saves must remain untouched.
8. Test a phone-sized viewport (390 x 844), panel scrolling, collection/research
   scrolling, zoom controls and dragging. Try reduced effects and mute.
9. Late-game prestige: requires Interstellar Commerce, all six worlds and $10M
   delivered during the run. Review exactly what resets before confirming.

## Architecture

| File | Responsibility |
|---|---|
| `src/cosmic/data.js` | Worlds, department placement, tuning, research, themes |
| `src/cosmic/simulation.js` | Deterministic aggregate production, inventory, cargo, upgrades, revenue, research, prestige |
| `src/cosmic/save.js` | Validation, storage, offline replay, explicit legacy import |
| `src/cosmic/SpaceScene.js` | Phaser camera, planets, real-cargo animation, pooled effects |
| `src/cosmic/planetArt.js` | Cohesive Canvas-native planets and cargo texture |
| `src/cosmic/productArt.js` | Generated-PNG registry and explicit retained-art fallback |
| `src/cosmic/ui.js`, `style.css` | Planet controls, collection, research, data/settings |
| `src/game/data/` | Preserved department/product catalogs |
| `tests/cosmic-simulation.test.js` | New economy, progress, offline and migration tests |

Simulation advances in deterministic one-second aggregate ticks and preserves
fractional elapsed time. Renderer frames and ship sprites never credit money.
Inventory/cargo retain their manufacture-time values across upgrades. Export
estimates respect capacity and fair department allocation. Delivered income is
a trailing 60-second average (shorter while the corporation is new), not a fake
per-second credit. Forecasts assume steady current products and available cargo
capacity; old stock causes an understandable transition after upgrades.

### Save safety

A Git checkpoint **d091e36** precedes the rebuild. The new key is
`cosmic-corporation-save-v1`. The old `idle-empire-save` key is never overwritten.
Data / Settings offers an original backup and an explicit legacy progress-import
preview. It carries money, highest product levels and converts former extra
lines/staff into throughput. Old manual routes, transport allocations and old
network inventory are archived rather than recreated. The original remains
available. Invalid new saves pause autosave to avoid overwriting damaged data.

Offline time is capped at eight hours; backward clock movement awards nothing.
This is a local single-player save, not a server-backed anti-cheat system.

## Art status

Seven genuine generated transparent PNG illustrations establish the new pilot:
Apple, Banana, Croissant, Chicken Breast, Canvas Sneakers, Golden Apple and
Celestial Cherry. Built-in `image_gen` mode was used; approved originals and
normalized exports are both in the project. See [the art guide](art/PRODUCT_ART_SPEC.md)
and [exact prompts/manifest](art/product-art-v1.json). Remaining products retain
existing art and are labeled in the interface. This is not a finished 350-item
art collection. No people, humanoids or pixel-art assets appear in the active view.

## Evaluation and remaining work

- Automated regression suite: **239 tests passing**, including 23 new tests.
- Production build passed. Vite retains the existing Phaser chunk-size warning.
  The built `dist/` game was also run through a separate preview server: actual
  canvas selection, delivery income, upgrades and research opened without
  runtime exceptions. See `art/qa/release/`.
- Isolated Chrome: inspected actual 1440 x 900 and 390 x 844 screenshots;
  tested purchases, Banana reveal, Croissant, meat-world unlock, collection,
  research, reload persistence, invalid/valid file imports, reduced effects,
  Curvature/interstellar access and the prestige review/confirmation. Later-game
  UI checks use controlled test saves rather than a claim of having played the
  whole campaign. No runtime exceptions in that run. Screenshots are in `art/qa/`.
- Optional repeatable browser smoke script: `node scripts/cosmic-browser-check.mjs`.
  It expects an isolated Chrome debugging endpoint on port 9223 and dev server
  on 8080. **Use a test browser profile**: it replaces the new game's save there.
- Sound cues are synthesized prototypes. Subjective audio quality, extended
  touch interaction and multi-hour balance still need player review.
- Eight-hour offline replay with all six worlds, eighteen active departments
  and maximum production/transport took about 1.3 seconds in a Node benchmark
  on the development machine. Reused production plans preserve the exact same
  results as individual ticks; timing will vary by device.
- Planets deliberately use a simpler shared illustration system. They are not
  claimed to be final bespoke painted world assets.
- Prestige is a functioning small framework, reusing six world definitions with
  two themes; there are no dozens of galaxies or 30 completed departments.

Next milestone: tune a complete first-hour progression run, improve planet
surface identities and cargo feedback based on playtesting, then extend the
approved product-art pipeline in small reviewed batches. Avoid adding another
management subsystem before that core loop feels right.
