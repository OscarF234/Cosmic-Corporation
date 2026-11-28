# Product art v2 — generation checkpoint

196 of the original 350 products have individually generated, reviewed and
integrated PNGs. This is unfinished work, not a claim that every department is
complete.

| Department | New art |
| --- | ---: |
| Fresh Picks | 50 / 50 |
| Primal Cuts | 50 / 50 |
| Golden Crust | 50 / 50 |
| Cosmic Sips | 45 / 50 |
| Crunch Central | 0 / 50 |
| Sole Society | 1 / 50 |
| Aesthetic Attires | 0 / 50 |

The built-in image generator returned HTTP 429 `usage_limit_reached` after
Lunar Lemonade and Comet Cola. Its reported reset is **2026-11-29 03:19:08 UTC**
(**November 28, 10:19:08 p.m. EST**), roughly twelve hours after the error rather
than the one-hour refill originally anticipated.

## Saved deliverables

- Runtime PNGs: `public/assets/products-v2/`, 512 × 512 RGBA.
- Original generated PNGs: `art/source/products-v2/`.
- Exact prompts and generation provenance: `art/product-art-v2.json`.
- Approved batch manifests: `art/batches/products-v2/`.
- Remaining IDs and coverage: `art/product-art-progress-v2.json`.
- Shared style and subject guidance: `art/product-art-prompt-guidance-v2.json`.
- Resume state: `art/product-art-resume-v2.json`.

Next subjects are Prismatic Punch, Solar Flare Soda, Eclipse Espresso, Celestial
Smoothie, Galactic Elixir, then Potato Chips. Do not rerun completed items or
substitute procedural images while the generation limit is active.

## Checks performed at this checkpoint

- `python art/qa/products-v2/validate_art.py`: 196 unique known IDs; all PNG/RGBA,
  512-square, genuine transparent alpha, 410-pixel visible framing; no duplicate
  file hashes. Results: `asset-validation.json`.
- Visually reviewed `fruit-review.png`, `meat-review.png`, `bakery-review.png`,
  `beverage-review.png` and `footwear-review.png`. Each pairs 128 px with 64 px.
  The outline treatment, broad shading and framing are coherent. Meat cuts
  intentionally share some forms; fantasy materials and cut shapes distinguish
  the later products. No obvious generation artifacts found in these sheets.
- `node art/qa/products-v2/check_registered_art.mjs`: all 196 PNGs load at native
  512-square resolution in the browser. Captured and visually reviewed actual
  panels for Celestial Macaron, Ground Beef and Comet Cola. No page overflow or
  runtime exceptions. Results: `browser-validation.json`.
- Existing `COSMIC_QA_ART=1` browser check passed: six reference panels, collection
  lock silhouettes, 160/64 px gallery, navy/light/transparency backdrops, mobile
  viewport without page overflow. Screenshots: `live/`.
- `npm.cmd test`: **251 passed, 0 failed** at this checkpoint.
- `node art/qa/products-v2/check_build.mjs`: production compilation passed with
  `write:false`, leaving the other agent's shared `dist` directory untouched.
  An initial inline Node invocation failed because its `--input-type=module`
  flag reached the Terser worker; the file-based QA runner corrected that
  invocation without changing the game's build configuration.

The in-game comparison gallery still displays the six reference products. The
normal collection and management panels use every registered v2 illustration.
The older shared UI pilot wording remains; this art pass did not edit the
other agent's UI or gameplay files. The art registration does not change product
IDs, values, requirements, upgrades or player saves. Browser QA uses an isolated
headless Chrome profile, not the player's browser save.
