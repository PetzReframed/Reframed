# The floor ran up the walls in the widescreen Arabia room's added sides

[Documentation](../../../../README.md) | [World](../../README.md) | [Widescreen playrooms](../../extended-rooms.md#activity-regions)

In the widescreen restored Arabia room the left wall runs towards the viewer.
Its foot drops from row 488 at the old left edge to row 600 at the picture's
edge. The floor of the left extension began at row 488 all the way, so up to
112 rows of that wall counted as floor for pets and toys. In the right
extension the back wall's foot drops from row 447 to row 470, and the floor
began at row 448, up to 22 rows up the wall.

A side extension takes its floor from the room's nearest authored floor
column. The restored room has no floor map of its own and uses the Arabia
module's map, whose first columns start the floor at row 488 and whose last at
row 448. Both heights fit the old edges and nothing beyond them.

The [region extension](../../../../../web/petz/native-wide-room-regions.js)
now gives both extensions their own floor profile through the
[surface-map extension](../../../../../web/petz/native-wide-room-surface-map.js).
Both wall feet are straight lines in the picture. The left one drops one row
every four columns outwards, the right one about one row every twenty. The
floor follows them in steps of four rows. On the left there are twenty-eight
steps of sixteen columns, from row 492 beside the old edge to row 600. On the
right there are six steps of eighty columns, from row 452 to row 472. Each step
starts at the lowest row the wall foot reaches in it, so no row of a wall is
floor. The floor begins at most four rows below the foot on the left and five
on the right. The authored columns keep their values, and Classic and the
stock Arabia room are unchanged.

Footsteps read their material from the copied column, and from its floor row
down that column is floor. The
[surface lookup](../../../../../web/petz/native-alpo-event-sound.js) now gives
the rows between the copied column's floor row and the extension's own floor
line the material that column has above its floor, so an added wall does not
answer as floor.

The three checks in
[native-wide-room-arabia-floor.test.mjs](../../../../../tests/petz/native-wide-room-arabia-floor.test.mjs)
pass in an asset-free source fixture with a floor map that has the Arabia
module's edge heights. They cover the floor height at each step of both
extensions, the distance from the wall foot in every extension column, the
unchanged authored columns, the lowest floor under a toy's width, the night
key, the material above and below the new floor line, the return to Classic
and the stock room. The wall feet were measured on fresh decodes of the
installed daytime and night pictures, as the first dark row going down each
wall, and both pictures agree.

In a desktop browser, with the game loaded from the source server and the
restored rooms shown in widescreen, the room held the thirty-four floor steps
given above, and the Room geometry overlay drew the Floor horizon along both
wall feet to the picture's edges. A toy taken from the Case was released over
the left wall with its lower edge at row 513, in a column where the floor now
begins at row 564. It fell to the floor and came to rest near the bottom of the
room. A pet walking in the extensions was not tried.
