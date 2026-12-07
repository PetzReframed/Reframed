# Detached pixels beside the restored Kitchen's open tap handles

The restored Petz 4 Kitchen showed a tiny detached gold pixel beside each opened
tap when its window was also open. This page covers the affected sprite frames
and the targeted transparency repair.

The handles are the two-frame `KnobA` and `KnobB` groups in
[`KITCHEN_SINK.spr`](../../../../../resources/restored-rooms/Kitchen/KITCHEN_SINK.spr).
Their rectangles are fully opaque and include the surrounding sill or garden.
The second frame of each group contains one detached handle-colored pixel:
local `(45, 6)` in `KnobA`, and `(3, 4)` in `KnobB`. The closed-window variants
have no corresponding stray handle pixel.

The same left-hand gold pixel is also baked into the underlying `OpenA` frame
of [`KITCHEN_WINDOWA.spr`](../../../../../resources/restored-rooms/Kitchen/KITCHEN_WINDOWA.spr)
at local `(131, 127)`, or room position `(497, 127)`. Making the handle pixel
transparent alone therefore exposes another copy of the defect.

The [knob draw path](../../../../../web/petz/native-kitchen-prop-phases.js)
uses a nonmutating sprite wrapper to make only those two positions transparent
before fixture lighting. The left window's matching pixel uses palette index
137, RGB `(47, 94, 43)`, matching the generated green repair. The right window
is unchanged. The wrapper preserves all original sprite groups, frame
descriptors and lighting cache identity so night lighting uses the same frame
extent and palette. The imported
SPRs, frame rectangles, playback, handle silhouettes and other background
pixels remain unchanged. The repair does not alter the Petz 5 handles.

Eight focused checks passed across
[knob coverage](../../../../../tests/petz/native-kitchen-knob-coverage.test.mjs),
[sink input](../../../../../tests/petz/native-kitchen-sink-input.test.mjs) and
[Kitchen lighting](../../../../../tests/petz/native-wide-room-kitchen-lighting.test.mjs).
Native-render comparisons covered eight handle/window states and four open-window
background crops across day and night. Closed-window variants were unchanged.
Each affected open-window variant differed only at its stray pixel. The left
window backing changed at that one pixel, and the right window was unchanged.

Visual inspection covered the complete 1920 by 1080 room for both open-window
handle variants in both lighting states, plus enlarged before-and-after sink
crops. These are component and native-render checks. Browser gameplay acceptance
has not been run.
