# Saves, feature tutorials and progression tests

## Existing-save repair

The downloaded failing save used the first fleet format: seven ships had
`legacyPermit: true`, but no `legacySource`. The newer validator required that
origin. `fleetSaveCompatibility.js` now reconstructs this known missing field
from each existing Earth export route, after checking the original save envelope.
It also updates the compatibility views of those same ships.

Money, inventory, stock, upgrade levels, research, cargo and delivery timestamps
are preserved. Conflicting cargo or a damaged checksum is still rejected. The
original Downloads file is untouched, and the first migrated storage write keeps
the previous original through the existing recovery system.

Reloading the game automatically migrates the existing save. If you need a file
to import, `test-saves/recovered-corporation.json` is a validated copy of that
downloaded corporation with the route-origin fields repaired. Its timestamp is
retained so ordinary offline progress can be calculated when it is imported.

## Tutorials

First-time feature explanations dim the screen, highlight the relevant control,
and point to it with an arrow. **Got it** acknowledges that explanation;
**Skip tutorials** disables automatic explanations. Escape acknowledges the current
one, and keyboard focus remains within the tutorial.

Acknowledgements are saved in the optional `tutorial` state. Old saves mark their
already-available features as understood instead of displaying every introduction
at once. Future unlocks still receive their own explanations. Use
**Settings → Replay feature tutorial** to review currently unlocked features.

The simulation keeps running underneath the guide. Guides wait for normal modal
panels and the offline earnings report to close. Offscreen controls are scrolled
into view, including clipping inside the mobile management dock. Planet highlights
track their moving positions.

## Testing forward and backward

Open **Settings → Start progression test**. The temporary toolbar has:

- **Previous milestone** and **Next milestone**
- **Replay tutorial**
- **Return to my save**

The nine milestones cover a new corporation, discoveries/deliveries, fleet,
planet expansion, crafting/research, production splitting, retail, specialized
logistics and curvature freight. These are explicit test fixtures, not new
economy or progression formulas.

Entering tests checkpoints your real corporation first. While testing, normal
autosave is blocked and import/reset cannot replace the protected run. Returning
restores the original corporation and credits normal elapsed idle time. Refreshing
also exits testing, loading the unchanged normal save. The temporary toolbar is
hidden while a tutorial is showing so it cannot obscure the highlighted control.

## Editing

- `src/cosmic/tutorialProgress.js`: feature text, unlock conditions and targets.
- `src/cosmic/tutorialUI.js`: display, focus handling and moving highlights.
- `src/cosmic/tutorial.css`: dimming, arrow, textbox and test-toolbar styling.
- `src/cosmic/progressionTesting.js`: the nine staged test configurations and
  preservation/restoration of the real run.
- `src/cosmic/progressionTestingUI.js`: forward/back/replay/return buttons.

## Validation

- Full suite: **505 tests passed**.
- Production build passed using `node scripts/cosmic-space-build-check.mjs`.
- The actual downloaded save was imported through Playwright MCP in an isolated
  browser context, retaining both worlds and all seven ships.
- All nine milestones were exercised forward and backward through MCP at desktop
  and mobile sizes. Normal saved data stayed unchanged during the test stages.
- Refreshing during a test returned to the real level-1150 planet, two worlds and
  seven ships; **Return to my save** was also checked.
- Tutorial panels and arrows were visually inspected at 1440×900 and 390×844.
  The mobile upgrade and product targets were verified inside their scrollable
  dock, not merely inside the browser viewport.

Browser evidence is in `art/qa/onboarding/`. No Computer Use/native input was used
for this final browser validation; it used the Playwright MCP connection.
