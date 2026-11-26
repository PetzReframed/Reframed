# Legacy Easter Basket shifts when restored

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Petz 4 Easter Basket gets its saved rectangle back before its film is set to the resting frame, so every save and reload moves a resting Basket one pixel right and ten pixels down. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Original Petz 4 HostLoad restores the saved rectangle before InitToyResources
sets the main film to frame 0. RestingA frame 25 has a different source
origin, so ordinary playback moves a saved resting Basket one pixel right
and ten pixels down. Each subsequent save/reload repeats the displacement.
The public MAIN baseline reproduces two consecutive shifts with zero-owner
Close and unchanged source pins.

Reframed establishes the loaded Basket's resting frame basis immediately
after InitToy and before nested loading. The frame index comes from the
actual RestingA group; no fixed displacement is applied. Existing animation
queues, reset flags, RNG calls, saved bounds and original save formats are
unchanged. Fresh construction and ordinary drops keep their existing path.
This correction is separate from preserving the origin during self-refill.
It restores the resting pose; it does not add arbitrary saved-animation replay.

Component regression uses actual HostLoad, original SPR playback, Basket
HostStuff, Egg creation and deferred self-release, with selected asset-init
and Egg-parent boundaries. The preimage shifts [415,430,594,555] to
[416,440,595,565]; the correction preserves resting bounds over two loads.
The combined suites pass 41 JavaScript and ten original-source checks,
including exact HostLoad/init ordering and frame bounds. The correction is
in `native-host-saved-objects.js` and `native-legacy-easter-basket.js`.

Both public runs pass two actual refreshes with exact resting rectangle
[565,430,744,555], drawing origin [351,120] and Basket ID 131. Each restored
Basket has one replacement Egg; extraction remains stable and ordinary
player dragging still moves the Basket. Both runtimes end with zero tracked Close owners and no browser
errors. These are resting-pose
checks, not arbitrary saved-animation replay.
