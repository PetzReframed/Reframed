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

Wild West's generic sky extension also covered the wooden facade on the right.
Its sky region `6` now adds only the exposed left sky at `[-448, 0, 0, 109]`.
The right wall retains mounting region `3` at `[1024, 0, 1472, 152]`, without
the overlapping sky rectangle. Original regions and fixtures are unchanged.

Wall region `3` also extends in Family Room, Kitchen, Arabia, Back Yard, Wild
West, Clothes Closet and Toy Closet. Normally, source bands that reach an original
edge continue into that side extension. Their height is capped by the floor
horizon, and Family Room's widescreen window stays outside the mounting area.
Family Room needs its entire exposed right wall, not only the original
under-window band. Its window sheet also contains bare wallpaper, so excluding
the sheet's full dimensions incorrectly rejected clocks and frames beside the
curtains. The added wall reaches y = 289 and excludes only the visible frame's
small overhang, `[1024, 0, 1040, 233]`.
Toy Closet needs an explicit right-wing wall because its plant keeps every
authored mounting band away from the original edge. The added wall reaches
from native x = 1024 to 1472 and stops above the trim at y = 327, with the
completed leaf overhang excluded. Its original center and outlet remain
unchanged.

Back Yard fence additions use separate panels with gaps for structural posts
and include the missing right panel at the native edge. Kitchen's explicit
wall rectangles exclude its appliances and stop above the trim. Beach
sunbathing region `7` keeps its original rug rectangle rather than extending
with the surrounding sand.

Kitchen and Wild West also need distinct floor heights in their added wings.
Repeating the original edge columns excluded exposed ground. The
[surface-map extension](../../../../../web/petz/native-wide-room-surface-map.js)
supplies the same floor profile to native point, span and average queries and
the debug overlay. Wild West floor activity regions follow that profile.
Kitchen's profile also replaces the deeper inherited fridge footprint at the
original left edge. Stored surface columns and material bytes remain unchanged,
and Classic restores their original behavior.

The helper updates the actual native rectangle vectors, selection weights and
aggregate bounds. The [widescreen room integration](../../../../../web/petz/native-wide-room.js)
restores original region data when widescreen ends or the room is left.
Repeated lighting changes do not accumulate extra rectangles or weights.
The restored Adoption Center also extends its native right-wall ledge from
`[720, 191, 975, 193]` to `[720, 191, 1472, 193]` and adds a left-wall ledge
at `[-448, 191, 40, 193]`. The gap keeps the building and bushes outside the
usable ledges. Classic restores the original right ledge and removes the
added left ledge.

Back Yard extends its left fence ledge and adds a separate right rail. Wild
West adds supports along the two new left fence beams, keeping the posts
outside those supports. These changes use native ledges and the same removal
and retained-reference cleanup as the Adoption Center walls.

Fixed regions `5`, `9`, `11`, `12` and `13`, other ledges and shelves, actor hitboxes,
empty regions and dynamically generated regions retain their original behavior.

Component checks in
[native-wide-room-regions.test.mjs](../../../../../tests/petz/native-wide-room-regions.test.mjs),
[native-wide-room-backyard.test.mjs](../../../../../tests/petz/native-wide-room-backyard.test.mjs),
[native-wide-room-wild-west.test.mjs](../../../../../tests/petz/native-wide-room-wild-west.test.mjs),
[native-wide-room-surface-map.test.mjs](../../../../../tests/petz/native-wide-room-surface-map.test.mjs),
[native-wide-room-stage.test.mjs](../../../../../tests/petz/native-wide-room-stage.test.mjs)
and [browser-debug-geometry.test.mjs](../../../../../tests/petz/browser-debug-geometry.test.mjs)
pass in an asset-free source fixture. They include native seed planting,
picture-frame mounting with the extended window and Toy Closet plant excluded,
School Clock mounting on the full Family Room right wall,
Toy Closet mounting across adjacent wall rectangles, Snow ground dragging,
debug alignment and exact Classic restoration. Native ledge queries cover both
Adoption Center walls and keep the building gap. Restoration checks exercise
the real on-ledge state exit before freeing the added wall, cancel dependent
plans and preserve a pet perched within the original right ledge. Back Yard
checks exercise all nine seed families and reject picture frames crossing
fence posts. Kitchen checks use native frame drops and floor queries. Wild
West checks preserve unrelated dynamic ledges and release ordinary toy mount
pointers before added supports are freed. They also verify both lighting states
keep sky watching off the right facade while preserving wall mounting, unrelated
regions and exact Classic restoration. Point, span, average and debug
horizon queries share the active profile, and Classic restores stored values.
The source-server import-route check also passes. Browser gameplay acceptance
remains pending.
