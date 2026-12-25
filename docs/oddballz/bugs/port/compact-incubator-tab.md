# The compact Incubator tab could not close the tray

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The Shelf’s button handler at `1150:0e3c` folds the Incubator on tab 9. Closing queues `ShlfB` and sends event 5. Reopening queues `ShlfA` and sends event 6. The Shelf draw at `1150:4b86` omits eggs, shadows, tray number and funnel while the crate is closed. The hatch-capable compact playpen previously showed the open tray at all times, including when its filmstrip contained both Shelf poses and the four tab frames.

The compact Shelf now uses those frames for the tab and both poses. Its physical egg stays unavailable until the tray reopens. The authored pointer replay checks the egg’s pixel before folding, after folding and after reopening. It presses the folded tray at the former egg position, then picks up Alder after reopening. [Shelf input](../../../../web/oddballz/shelf-contents.js) · [Authored replay](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)

The Incubator pointer replay passed. The main Shelf tab, button 6 in the same original input routine, has its own four-frame sequence. Folding it selects `ShlfC`, hides the toy and egg slots, and disables the Incubator tab. Reopening restores `ShlfA` if the tray was open or `ShlfB` if it was folded. Compact bundles with the main tab and its folded Shelf artwork now use these transitions as well.

The main Shelf pointer replay passed with both tray positions.
