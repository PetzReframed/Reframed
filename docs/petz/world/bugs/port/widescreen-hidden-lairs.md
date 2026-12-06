# Hidden lair anchors fell inside widescreen rooms

[Documentation](../../../../README.md) | [World](../../README.md) | [Widescreen playrooms](../../extended-rooms.md#hidden-lair-anchors)

Rooms can place invisible lair sprites beyond the Classic playfield to hold
visitors and provide their entrances. Widescreen expanded the playfield
around those original coordinates, leaving some hidden holding and entry
points inside the added space.

The [lair controller](../../../../../web/petz/native-wide-room-lairs.js)
processes each room's native lair list in both stock and restored room sets.
After widescreen artwork is installed, a lair whose rectangle was fully
outside Classic moves beyond the same expanded edge. Side anchors move 448
pixels outward and bottom anchors move 312 pixels down, keeping their
original distance from the boundary. Visible and partly visible lairs stay
where they were.

For example, the Back Yard and Snow anchors at `[-50, 700, -49, 701]` and
`[1100, 275, 1101, 276]` move to `[-498, 700, -497, 701]` and
`[1548, 275, 1549, 276]`. Kitchen's anchor at x = 1100 moves outward, while
its anchors at x = 237 and x = 1007 retain their original positions.

Movement follows the native draw-point path and keeps contained sprites
aligned with their lair. The
[widescreen integration](../../../../../web/petz/native-wide-room.js)
restores the original geometry when returning to Classic or leaving a room.

The 17 focused checks in
[native-wide-room-lairs.test.mjs](../../../../../tests/petz/native-wide-room-lairs.test.mjs),
[native-wide-room-stage.test.mjs](../../../../../tests/petz/native-wide-room-stage.test.mjs),
[native-mouse-target.test.mjs](../../../../../tests/petz/native-mouse-target.test.mjs)
and [native-lair-phases.test.mjs](../../../../../tests/petz/native-lair-phases.test.mjs)
pass in an asset-free source fixture. They exercise native contained-mouse
movement, live home targeting, unchanged visible entrances, repeated lighting
installation, room changes and Classic restoration. The source-server import
route check also passes. Browser gameplay acceptance remains pending.
