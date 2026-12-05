# Activity regions stayed inside the original room

[Documentation](../../../../README.md) | [World](../../README.md) | [Widescreen playrooms](../../extended-rooms.md#activity-regions)

In restored Petz 4 widescreen rooms, pets could enter the added floor while
activities that chose destinations from native room regions remained confined
to the original room. The debug overlay showed the same small regions because
the gameplay rectangle lists, selection weights and bounds had not expanded
with the playfield.

The [region extension](../../../../../web/petz/native-wide-room-regions.js)
keeps every original rectangle and adds only the surrounding terrain suitable
for that room's supported activities. Adoption Center's added grass excludes
the central path only between the original bottom and native y = 820. Grass
below that remains available. Back Yard digging follows the soil's original vertical
band. South Seas Island retains its shoreline limits and excludes the bottom
water from floor activities. Sky and Snow Scene snowball areas are extended
separately from floor regions.

Wall region `3` also extends in Family Room, Kitchen, Arabia, Back Yard, Wild
West, Clothes Closet and Toy Closet. Only source bands that reach an original
edge continue into that side extension. Their height is capped by the floor
horizon, and Family Room's widescreen window stays outside the mounting area.

The helper updates the actual native rectangle vectors, selection weights and
aggregate bounds. The [widescreen room integration](../../../../../web/petz/native-wide-room.js)
restores original region data when widescreen ends or the room is left.
Repeated lighting changes do not accumulate extra rectangles or weights.
The restored Adoption Center also extends its native right-wall ledge from
`[720, 191, 975, 193]` to `[720, 191, 1472, 193]` and adds a left-wall ledge
at `[-448, 191, 40, 193]`. The gap keeps the building and bushes outside the
usable ledges. Classic restores the original right ledge and removes the
added left ledge.

Fixed regions `5`, `9`, `11`, `12` and `13`, other ledges and shelves, actor hitboxes,
empty regions and dynamically generated regions retain their original behavior.

The 25 component checks in
[native-wide-room-regions.test.mjs](../../../../../tests/petz/native-wide-room-regions.test.mjs),
[native-wide-room-stage.test.mjs](../../../../../tests/petz/native-wide-room-stage.test.mjs)
and [browser-debug-geometry.test.mjs](../../../../../tests/petz/browser-debug-geometry.test.mjs)
pass in an asset-free source fixture. They include native seed planting,
picture-frame mounting with the extended window excluded, Snow ground dragging,
debug alignment and exact Classic restoration. The source-server import-route
check also passes. Focused checks for the Adoption Center ledge extension
and browser gameplay acceptance remain pending.
