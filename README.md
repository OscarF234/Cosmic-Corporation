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

- Earth headquarters and ten Universe 1 production planets: six normal worlds and four hidden worlds.
- One department per planet, with fifty products each: 1,500 lifetime collectibles.
- Product Level with accelerating hold purchases, and ten deliberate Packaging & Shipping milestones.
- Independent cargo ships with complete outbound/delivery/return/loading cycles.
- Automatic level milestones, permanent quest rewards, branching research and optional prestige.
- Lifetime discoveries and research persist across prestige; the active run resets separately.
- Existing art, presentation, sounds and UI layouts retained. New catalog illustrations are pending, without substitute art.
- Historical save migration, validated backups, import/export, reset and consistent offline replay up to 24 hours.

See [DISCOVERY_REWARD_REPORT.md](DISCOVERY_REWARD_REPORT.md) for current discovery rewards, older-planet income and measured progression. [DISCOVERY_PACING_REPORT.md](DISCOVERY_PACING_REPORT.md) retains the preceding continuous-price analysis, and [PROGRESSION.md](PROGRESSION.md) retains historical architecture and migration notes.

The connected research tree, fixed investment prices, proportional quest discounts and current simulation results are documented in [RESEARCH_BALANCE_REPORT.md](RESEARCH_BALANCE_REPORT.md).

## Quick playtest

1. Start with $25 on Verdara / Fresh Picks. Goods leave at four seconds; only delivery at Earth adds money. The first 3.2 apples pay $2.40 at ten seconds.
2. Develop Product Level toward Banana (10), Orange (25), and the first milestone (50). Click for one level or hold to repeat; each level pays its exact quote.
3. Establish Hearthwyn / Golden Crust with Verdara at level 300 and $15 million saved. Keep both planets producing and try a nearby milestone on an older world.
4. Save for a Packaging & Shipping milestone. Confirm its additional ships operate independently and that returning ships cannot collect cargo.
5. Research in order. Quest points discount purchases; Curvature opens interstellar industries without resetting the corporation.
6. Export/reload/import in each ship phase. Earnings should never be paid twice. Try an invalid file; backups and the archived IdleEmpire key should survive.
7. Compare continued expansion with optional prestige after nine worlds, Interstellar Commerce and the required delivered revenue. Check lifetime discoveries and quest rewards remain afterward.

## Architecture

| File | Responsibility |
|---|---|
| `src/cosmic/data.js` | Worlds, department placement, tuning, research, themes |
| `src/cosmic/simulation.js` | Deterministic production, ship lifecycles, upgrades, revenue, quests, research, prestige |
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
estimates respect capacity, fleet size and full round trips. Delivered income is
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

- Current overhaul verification and balance results are in [PROGRESSION.md](PROGRESSION.md) and [BALANCE_REPORT.md](BALANCE_REPORT.md). Earlier presentation QA is listed below.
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
- An eight-hour replay with all thirty worlds and 720 ships took about 3.6 seconds in a local Node benchmark. Live and offline transitions use the same clock and ship state machine; timing varies by device.
- Planets deliberately use a simpler shared illustration system. They are not
  claimed to be final bespoke painted world assets.
- Prestige retains research and lifetime knowledge while restarting the thirty-world progression; the 21 new catalogs have gameplay definitions but their illustrations remain pending.

## Manufacturing and Earth market

At Verdara Product Level 500, open **Manufacturing** below Research to browse
recipes and queue crafting batches. Earth has one action: **Custom Orders**.
Choose **Make items** on an order to open its recipe with the requested quantity.
Each planet produces one product at a time. Click its product artwork to select
a discovered product and configure stockpiling, autosell, or a stock target.
For recipes using several products from the same planet, switch between them;
the Supply Manager can automate this. **Follow newest discoveries** restores
the default production choice.

The recipe registry preserves 54 existing recipes and adds 12 Universe 1 chains with real catalog ingredients and reusable manufacturing
chains. Orders award cash and Corporate Tokens. Tokens unlock hidden-planet charters and can hire permanent managers
for repeats, a second workshop, ingredient supply and automatic order fulfillment.
Managers can be paused. Jobs, inventory and deliveries continue offline under
the existing 24-hour limit. Prestige retains tokens and managers while resetting
physical goods, queues and orders; manufacturing reopens at level 500.

See [MANUFACTURING_REPORT.md](MANUFACTURING_REPORT.md) for rules, migration,
candidate balancing parameters and simulation results. Reproduce comparisons
with `node scripts/manufacturing-balance.mjs`, offline performance with
`node scripts/manufacturing-offline-benchmark.mjs`, and isolated browser checks
with `node scripts/cosmic-manufacturing-check.mjs` (QA Chrome on 9229, dev server
on 8091; this replaces saves **only in the dedicated test browser profile**).


Universe 1 uses Verdara, Hearthwyn, Emberfall, Crispora, Siporia and Rootara as its
six money-unlocked worlds. Manufacturing orders fund Xenara (30 tokens),
Prismora (120), Vitarion (300) and Asterelle (600). Click the Corporate Token
balance or **Hidden worlds** in Manufacturing to inspect requirements and
completion. Each world has 50 products; hidden-world completion requires all
50 current-run discoveries and the actual level cap, currently 10,000. Later
charters also require a crafted Alien Welcome Box, Crystal Keepsake Set and
Living Power Cell, respectively.

Charters and completion achievements survive prestige. Retired world progress
and unsupported factory activity remain in a validated frozen save snapshot;
retired catalogs are preserved without running those worlds in Universe 1.
See [UNIVERSE1_REPORT.md](UNIVERSE1_REPORT.md) for the complete roster, configurable
requirements, simulation assumptions and measured token earning timelines.
Reproduce with `node scripts/universe1-balance.mjs` and
`node scripts/cosmic-universe1-check.mjs` (dedicated QA profile on 9229, server 8091).
