# Indoor mall prototype

This study is retained as a reference. The actual playable game at `/` now uses
Fresh Picks on the left, a central vertical corridor, Primal Cuts on the right,
and parking below. See `README.md` for the live layout and editing locations.

Open `/mall-prototype.html` on the existing Vite server (`npm.cmd run dev-nolog`). Drag the scene to pan, scroll to zoom, and use Recenter to return to the overview.

This is a separate animated Phaser scene for evaluating the visual direction. It has one fruit shop, one meat shop, a shared indoor concourse, three customers and two cashiers. Customer browsing and checkout pauses are presentation loops; the prototype has no economy or save access. The existing game and upgrade panels are unchanged.

## How the 2.5D view works

Floor coordinates remain ordinary 2D positions. `project()` in `src/mall-prototype/layout.js` maps them onto two angled screen axes; height subtracts from screen Y. Fixtures use top, front and side polygons with consistent lighting. Characters remain upright 2D illustrations and are sorted by their projected foot position so they overlap the fixtures. There is no 3D engine, shader pipeline or new dependency.

The art uses a shared teal architectural shell and tiled arcade, with timber/green produce fixtures and coral/glass meat fixtures. It reuses the current game's product SVG illustrations. This simple depth sorting is suitable for the deliberately small, fixed layout; a larger mall would need finer sorting for long walls and furniture.

## Files to edit

- `src/mall-prototype/layout.js`: dimensions, fixture positions, customer routes and uniforms.
- `src/mall-prototype/drawMall.js`: architecture, fixture shapes, palette, signs and product arrangement.
- `src/mall-prototype/drawPeople.js`: chibi character drawing and animation.
- `src/mall-prototype/Walkers.js`: small renderer-independent movement/pause model.
- `src/mall-prototype/MallPrototypeScene.js`: loading, composition, camera and scene updates.
- `src/mall-prototype/main.js`: isolated Phaser entry and responsive high-resolution canvas.
- `mall-prototype.html`: preview wrapper and camera controls.

The production Vite configuration includes both the existing game and this prototype as separate HTML entries. `/` still opens the existing game.
