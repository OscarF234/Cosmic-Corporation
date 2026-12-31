# Crafted product illustrations

All 108 existing crafted recipes now have PNG artwork and their established product names. This pass added the 87 previously missing department/industry illustrations; the ten fruit crafts and eleven logistics illustrations are retained.

- Runtime PNGs: `public/assets/crafted-industry-v2/`
- Original generated PNGs: `art/source/crafted-industry-v2/`
- Names, prompts and output paths: `art/crafted-industry-jobs-v2.json`
- Completed asset manifest: `art/crafted-industry-v2.json`
- Shared artwork resolver: `src/cosmic/materialArt.js`
- Generated ID index: `src/cosmic/craftedIndustryArt.js`
- Recipe names and data: `src/cosmic/industryCrafting.js`, `craftingRecipes.js`, and `logisticsRecipes.js`

The built-in image_gen tool generated each illustration separately. Every asset uses transparent RGBA, dark navy contours, upper-left lighting and broad cel shading. Runtime exports are 512 x 512 pixels, with a centered visible extent of approximately 410 pixels. Names are rendered by the game rather than embedded in the image. Craft, Inventory, Research and demand panels share the resolver. Research recipe headings and prerequisite buttons display the actual product names without changing technology IDs or save data.

## Review and validation

Run `python scripts/review-crafted-art.py` to validate PNG size/transparency/framing and regenerate the 64px and 160px review sheets in `art/qa/crafted-industry-v2/`. This only composites previews; it does not modify the illustrations.

Run `node --test tests/cosmic-crafted-art.test.js` to check that every crafted recipe resolves to an existing PNG with its real name and accessible image label.

Art registration is resumable: `node scripts/crafted-industry-art.mjs list 4` lists missing assets, and `register <batch.json>` normalizes approved generated sources through `prepare-product-art.py`. Existing assets are never overwritten by registration. The current queue is complete: 87 / 87.

Craft and Research screenshots are saved alongside the review sheets. Live browser checks use a separate test context, preserving the player's normal save. This artwork pass does not change recipe inputs, output quantities, research costs, economy or progression.
