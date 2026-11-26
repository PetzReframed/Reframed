# Outer Salon clothing thumbnails are visible but cannot be picked up

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original clothes closet rejects a press outside its inventory rectangle before it tests the cells, so an outer garment, whose thumbnail reaches past that rectangle, cannot be picked up at its visible centre. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original clothes closet lays out five columns with the outer column centers
at the edges of its ToysA inventory rectangle. Garment thumbnails extend beyond
those edges. Sprite_CClo::RunClicks (4e5c61..4e5c8b) rejects a pointer outside
ToysA before checking the individual cells, so a visibly displayed outer garment
can fail to respond. The layout in FixRects (4e61e0..4e641d) and the drawing
placement are consistent; scrolling changes which garment occupies the cell,
not an uninitialized hit map.

Two fresh WORKER observations isolate the boundary. With ToysA ending at x=903,
the rightmost thumbnail spans x=883..925: its visible center (904,223) does not
pick it up before arrow input, whereas the interior point (893,223) does.
These are
pre-fix observations, not acceptance of the correction.

Reframed retains the original inventory-cell pickup behavior and additionally
accepts a pointer outside ToysA only when it lies inside that cell, the closet's
SizeA clip, and the displayed thumbnail's rectangle. Drawing and this additional
hit test share the same frame-placement calculation. Blank exterior space,
exclusive rectangle edges, cooldowns, missing thumbnails and held/other-picked
actor gates remain protected. This is a rectangular thumbnail footprint, not a
new per-pixel opacity hit test. Arrow behavior, native clothing creation and
ownership, and saved .pet/.clo/scene formats are unchanged.

Code: web/petz/native-clothes-closet.js.
Tests: tests/petz/native-clothes-closet-input.test.mjs reproduces both outer-center
misses before the fix and checks the narrow allowance and rejection gates;
tests/petz/test_native_clothes_closet_input.py pins the original four inventory-edge
comparisons and their jumps past the cell loop against the verified executable.
The focused run passes 10 JavaScript tests (including existing Salon coverage)
and 9 original-source tests, with no skips. The component loader deliberately
returns null after recording the type-2 garment request; it establishes hit
routing, not complete garment ownership or rendering.

Actual Edge main-thread and worker checks in
`tests/petz/check_browser_native_salon_controls.py` take all six outer-column garments
through real input before any arrow click, verify their exact held modules and
release them, then repeat after Close and reload. Each runtime completes two
zero-owner Closes with unchanged sources. See [Salon control checks](../../../testing/salon-and-clothing.md#salon-clothing-and-case-controls).

The separate Case-handle priority correction is documented as
[Reframed interface behavior](../../salon-and-clothes-closet.md#salon-wardrobe-and-case), not as a
verified original-executable defect.
