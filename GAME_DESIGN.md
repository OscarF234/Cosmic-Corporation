# Cosmic Corporation - current game direction

## Core loop

Earth headquarters receives automatic exports from a small, memorable set of
production worlds. Unlock worlds and departments, discover increasingly absurd
products, improve value/speed/transport, research new capabilities, and expand
beyond the home system. Products are the collectible stars of the game.

No customers, employees, humanoids, manual routes, market policies or stacked
factory floors are part of the active rebuild. Earlier design records are
preserved under `art/previous-factory-design.md`.

## Implemented foundation

Venus, Mars and Europa each offer three departments. Asterion Reach adds Aurora,
Cinder and Elysium after CURVATURE PROPULSION. All seven department names and
350 product records survive. Departments have independent value and speed;
transport is shared per world. All production continues regardless of selection.

Goods move through manufacture, waiting inventory, in-flight cargo and delivery.
Only delivered value credits cash. Existing units retain their manufacture-time
value; no upgrade retroactively inflates a shipment. Capacity is shared fairly.
Upgrades show current/next performance, exact bulk cost and potential exports.
Delivered income is a rolling receipt average, visibly separate from potential.

Research branches: Manufacturing, Logistics, Business and Space Technology.
CURVATURE PROPULSION is a capability unlock, never a mandatory reset. Optional
galaxy prestige is a separate late-game action with an explicit reset/retain
review. Permanent charters add 12% product value apiece; all research and product
collection records remain. This is a small extensible framework, not a large
finished galaxy campaign.

## Presentation

Dark navy space, controlled atmosphere, distinct colored planets, restrained
cargo trails and angular beveled UI. Products have richer shading and detail
than world geometry. Seven generated PNGs establish the illustration standard;
remaining products are explicitly retained art pending a new pass. Sound is a
lightweight synthesized prototype. Reduced effects removes nonessential pops,
particles and trails while retaining cargo and economic information.

## Design principles

- Expansion opens interesting products and choices instead of repetitive chores.
- Simple upgrades and automatic transportation; no route micromanagement.
- Clear real receipts, no fabricated earnings from animations.
- Frequent attainable early discoveries, longer later milestones.
- Few visible worlds per system; pan/zoom and direct shortcuts remain readable.
- No punishment for imperfect optimization beyond recoverable inventory delays.
- Separate numerical simulation, rendering, UI, data and persistence.
- Preserve earlier saves separately, offer explicit reviewed migration.

## Deliberate next milestones

1. Evaluate and tune the first hour, transport bottlenecks and discovery pacing.
2. Review the seven-item art pilot at actual sizes, then add consistent batches
   across beverage, snack and clothing before expanding the department roster.
3. Refine planet surfaces, delivery feedback, audio and touch readability.
4. Add genuinely different later worlds/research only after the core experience
   passes longer playtesting. Expand the prestige framework without turning it
   into another repetitive unlock treadmill.

Full formulas and tuning live in `src/cosmic/data.js`, `simulation.js` and the
preserved `src/game/data/products.js` catalogs. See README for runnable checks,
known limitations and save behavior.
