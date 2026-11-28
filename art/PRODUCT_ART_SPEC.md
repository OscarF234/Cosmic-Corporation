# Cosmic Corporation: product illustration standard v1

This is a seven-item art pilot, not a completed 350-item collection. All seven
images were generated with the built-in `image_gen` tool in default built-in
mode, requesting transparent backgrounds. No CLI, API key, SVG drawing or Canvas
drawing was used to manufacture these new product illustrations.

## Shared visual specification

- Runtime canvas: **512 × 512 RGBA PNG**. Keep the original generated PNG too.
- Framing: longest visible dimension about 410 px (80%); centered, no cropping.
- View: consistent three-quarter view; rounded, recognizable silhouettes.
- Lighting: warm upper-left key, cooler lower-right shadow/reflected light.
- Outline: smooth dark navy contour, medium weight; thinner interior contours.
- Shading: controlled gradients and large cel-shaded regions. One deliberate
  glossy highlight; avoid speckled texture, painterly noise and micro-detail.
- Palette: saturated primary material, two or three supporting shades. Products
  should read against dark navy at 64 px, and hold up at 150–192 px.
- Ordinary items: appealing physical materials, no magical glow.
- Premium items: change material (gold/crystal), then add restrained highlights.
- Cosmic items: distinctive luminous material and a few intentional accents.
- Transparent background: genuine alpha, no baked checkerboard, ground plane,
  frame, text, watermark or detached drop shadow. No characters or faces.
- No pixel art, photographic rendering, emoji or flat monochrome substitutes.
- Naming: product-data ID in kebab-case, e.g. `celestial-cherry.png`.

## Approved pilot

Apple, Banana, Croissant, Chicken Breast, Canvas Sneakers, Golden Apple and
Celestial Cherry. Ordinary food, manufactured goods, premium and cosmic
materials are represented. Review `qa/product-art-scale-check.png` at 64/128 px.
The sneaker is slightly more textured than the food; use the restrained food
shading as the target when extending the set.

## Repeatable workflow

1. Read the shared prompt and exact item prompts in `product-art-v1.json`.
2. Generate **one asset per built-in call**, requesting transparency. Use an
   approved pilot as a visual reference when appropriate. Keep the light,
   contour weight and scale consistent; do not batch unrelated styles.
3. Inspect the generated image. Reject/regenerate broken silhouettes, stray
   details, fake transparency, illegible materials or inconsistent lighting.
4. Copy the chosen source into `art/source/products-v1/`. Record its prompt,
   source and runtime paths in the manifest. The generated-origin path is
   provenance only; the project includes all approved sources locally.
5. Run `python scripts/prepare-product-art.py` (requires Python and Pillow).
   It only crops alpha bounds, resizes with Lanczos, centers and exports PNGs.
   It never draws substitute art. Existing project copies take precedence over
   the machine-specific generation origin.
6. Add the ID to `src/cosmic/productArt.js`. Keep product names/IDs unchanged.
7. Inspect at 64 px, the actual management-panel size and against dark navy.
   Check alpha, edge halos, visual weight and relationship to adjacent items.

The game explicitly labels all other items as retained illustrations pending
the new art pass. They use the existing SVG collection rather than pretending
350 newly generated illustrations already exist. Planets and cargo craft use a
separate, intentionally simpler Canvas-native visual system.
