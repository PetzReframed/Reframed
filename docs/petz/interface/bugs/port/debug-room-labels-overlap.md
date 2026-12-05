# Debug room labels overlapped

The room-geometry overlay placed every label at its region or boundary's starting
point. Nearby or coincident regions therefore drew their names on top of each
other, and labels near the top-left corner could disappear behind the legend.

The [overlay renderer](../../../../../web/petz/browser-debug-geometry-frames.js)
measures the text and places each label in nearby free space within the viewport.
It reserves the legend's area and connects displaced labels to their original
geometry with colored lines. The region, shelf and interaction outlines keep
their live coordinates. Long labels use an ellipsis, and a crowded view reports
how many labels could not fit while retaining every outline.

The focused [frame checks](../../../../../tests/petz/browser-debug-geometry-frames.test.mjs)
cover coincident rectangle and polygon labels, the legend and viewport edges,
display scaling, connector anchors, stable placement and crowded-view reporting.
See [Options checks](../../../testing/options-and-windows.md#room-boundary-and-hitbox-overlay)
for the verification scope and browser gameplay limits.
