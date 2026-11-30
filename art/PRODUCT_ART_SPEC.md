# Cosmic Corporation - semi-flat product art standard v2

The user approved the original nine departments, then authorized the additional
21 departments: 1,500 product entries across 30 departments. Rainbow Slushie is
shared by beverages and frozen goods, so the full collection needs 1,499 unique
illustrations. The original nine departments are complete. The expanded pass is
in progress; `product-art-progress-v2.json` records actual coverage, while the
resume checkpoint lists the exact remaining IDs. Do not interpret the expanded
queue as completed artwork.
The built-in `image_gen` tool generates each transparent illustration separately.
The new Apple is the shared visual style reference for subsequent calls.
The user's two reference attachments were not visible in the current turn, so
this pilot follows the written comparison and the existing project's artwork.

## Target style

A polished semi-flat cartoon collectible: more dimensional than a simple vector
symbol, cleaner and less glossy than the previous v1 illustrations. Favor broad,
intentional cel-shading shapes, not textured rendering or complex gradients.

| Attribute | Standard |
| --- | --- |
| Runtime canvas | 512 x 512, 8-bit RGBA PNG, genuine transparent alpha |
| Framing | Visible longest dimension 410 px / 80%; centered with balanced padding |
| Perspective | Gentle three-quarter side view; show a top plane where useful |
| Contours | Moderate dark navy outer contour; thinner internal divisions |
| Contour target | Roughly 5-7 px at 512 px; readable, not a dominant sticker border |
| Materials | 2-4 principal tones per material; one broad lower-right cel shadow |
| Lighting | Upper-left light plane, lower-right shadow; no opposing rim lights |
| Highlights | One or two controlled patches; avoid large white glossy reflections |
| Color | Vibrant primary material; restrained supporting palette |
| Detail | Features readable at 64 px; no stitching, grain, tiny veins or flaky noise |
| Scaling | Smooth PNG downsampling, never nearest-neighbor/pixel-art filtering |
| Naming | Existing stable product ID, e.g. `running-shoes.png`; names stay unchanged |

A slight soft transition within a broad color region is acceptable; a realistic
rendering made of many glossy gradients is not. Antialiasing naturally produces
more RGB values than the 2-4 principal material tones. Do not quantize the PNG
into a hard indexed palette and damage its edges.

## The six references

- **Apple** (`fruit:apple`): short highlight, broad coral/red/burgundy regions.
- **Pineapple** (`fruit:pineapple`): chunky leaf crown, readable broad diamond plates.
- **Croissant** (`bakery:croissant`): five simple pastry sections, warm underside.
- **Beef Steak** (`meat:beef-steak`): clear side thickness, a few broad marbling shapes.
- **Running Shoes** (`footwear:running-shoes`): one shoe illustration, three lace bars,
  no logos/mesh/stitching. Preserve the existing plural product name.
- **Crystal Dragon Fruit** (`fruit:crystal-dragon-fruit`): large crystalline facets
  and a turquoise leaf silhouette; the same contour and shading language.

The pineapple is naturally narrower than the croissant and shoe when matching
maximum framing. It remains recognizable at 64 px; do not stretch it to equal
width. The running shoe's larger light patch and the crystal fruit's brighter
facet are deliberate material differences. These are review points when scaling
the collection, not justification for letting each department develop a new style.

## Rarity

Ordinary products use simple materials and restrained highlights. Mid-tier items
add a distinctive shape or trim. High-tier items introduce exotic materials and
controlled luminous details. Cosmic items retain the same contours and broad
shading while adding unusual silhouettes. Prefer separate Phaser glow/particle
layers for future animated rarity effects; no detached glow or orbiting particles
are baked into these PNGs. Existing unlock effects are unchanged.

## Pipeline and paths

1. Keep the shared style lock and subject-specific prompts in `product-art-v2.json`.
   Generate one actual raster asset per built-in call, requesting transparency.
   Use `art/source/products-v2/apple.png` as the style reference, not a subject
   template. Future subjects must have their own thoughtful silhouettes.
2. Inspect the original directly or on a large contact sheet with a small-size
   comparison; inspect full size when details need closer review. Regenerate artifacts, unintended branding,
   excessive detail, mismatched lighting or fake transparency. Never repair a
   weak result by substituting a procedural drawing.
3. Copy approved originals to `art/source/products-v2/<product-id>.png` and record
   provenance and exact prompts in the manifest. Machine-specific generation
   origins are audit information; every approved source is included in the repo.
4. Normalize using the existing non-painting preparation script:

   ```sh
   python scripts/prepare-product-art.py art/product-art-v2.json
   ```

   Requires Pillow. It crops transparent margins, preserves alpha, resizes with
   Lanczos, centers on 512 px and writes `public/assets/products-v2/`. It does not
   draw or repaint the illustration. Keep v1 files intact for comparison/rollback.
5. Run `scripts/register-product-art.py` with a reviewed batch manifest. It updates
   `src/cosmic/productArtCatalog.js` and the progress manifest. The resolver in
   `src/cosmic/productArt.js` supplies
   Phaser texture loading, management panels, collection cards and art previews.
   Product names, IDs, unlock levels, values and saves must remain untouched.
6. Inspect on navy, light and checkerboard backgrounds at **64 px and 160 px**.
   Compare the entire batch side by side, including different material types.
7. Extend in small reviewed batches after the six references are approved.
   For a 1,500-item collection, organize manifests by department/batch and keep
   the shared style specification versioned. Do not generate unrelated styles
   and attempt to normalize them into consistency only through resizing.

## How to review in the game

Open **Data / Settings -> Product art preview**, or **Collection -> Compare new
product art**. Both routes show the exact same six PNGs at 160 px and 64 px, with
Navy / Light / Transparency backdrops. Smaller screens scroll horizontally to
preserve the comparison sizes. This read-only gallery includes a late-game art
sample; it does not unlock or level up any product.

Normal management/collection views automatically use v2 for all registered IDs.
Locked collection entries retain their silhouettes and hidden names. Earlier
PNGs and retained catalog illustrations remain labeled as awaiting a style pass.
New department entries retain their catalog `artStatus: pending` until their PNG
is registered. The approved `isProductArtPending` resolver makes reviewed images
visible in the collection, previews, unlock reveals and management panels without
changing product data, progression or saves.

## Validation

- All six runtime files have transparent RGBA, 512 px square canvases and a
  410 px maximum visible bounding dimension. See `qa/products-v2/reference-set.png`.
- The comparison includes 160 px, 64 px and checkerboard compositing. No external
  shadow or glow is baked into the files. No visible generation artifacts were
  found during this pilot review.
- Browser screenshots in `qa/products-v2/live/` cover the real gallery, collection
  and all six product management panels. Late-game panels use isolated test
  saves, never the player's save.
- This is an internally consistent reference set ready for player evaluation,
  not a claim that all existing product artwork now matches or that the art
  direction is finally approved. The missing supplied attachments prevent an
  exact comparison with those particular images.

Current batch validation and review sheets are described in
`qa/products-v2/REVIEW_STATUS.md`. The six-item in-game comparison remains a
stable style reference rather than a gallery of every generated product. The
shared UI still uses the earlier pilot label; it was left untouched while
another agent works in this project.

The previous specification is archived as `PRODUCT_ART_SPEC-v1.md`; its original
assets and exact prompts remain available in the v1 folders and manifest.
