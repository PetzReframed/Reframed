# The dishwasher's top was not a ledge in the widescreen restored Kitchen

[Documentation](../../../../README.md) | [World](../../README.md) | [Widescreen playrooms](../../extended-rooms.md#activity-regions)

The restored Kitchen's dishwasher stands across the old left edge. The
original picture shows only a sliver of it beside the fridge, and the room has
ledges on the shelf and on both counter tops but none on the dishwasher. The
widescreen picture shows the whole appliance with a top as deep as the
counter's. That top had no ledge either, so it could not hold a toy or a pet as
the counter tops do.

The [region extension](../../../../../web/petz/native-wide-room-regions.js)
now adds a ledge on the top while the widescreen Kitchen is shown, the way it
adds the rail ledges of the Back Yard and the Wild West. The top is a
parallelogram from row 145, at the wall, to row 167, at its front edge. Its
left end slants from native x = -174 at the front to -140 at the wall, and its
right end from 3 at the front to 20 at the fridge. The ledge is the rectangle
`[-148, 150, 5, 165]`. It lies on the rows of the counter ledges and inside
both slanted ends at every row, so nothing rests beside the top. It takes the
counter ledge's flags. It stays attached to the room during travel like the
other added ledges, and Classic and the Petz 5 Kitchen do not have it. The
stove, which crosses the old right edge, keeps no ledge, as the authored
counter ledge ends at its left side.

The check in
[native-wide-room-regions.test.mjs](../../../../../tests/petz/native-wide-room-regions.test.mjs)
builds the restored Kitchen with its authored ledges in an asset-free source
fixture. It covers the added rectangle and its flags, one ledge across the day
and night keys, the ledge kept across leaving and re-entering the room, its
removal on Classic and its absence in the Petz 5 Kitchen. The top's outline was
measured on the assembled daytime picture, a fresh decode of the installed
widescreen picture over the original.

In a desktop browser, with the game loaded from the source server and the
restored rooms shown in widescreen, the Room geometry overlay drew the added
ledge on the dishwasher's top, inside both slanted ends. A toy taken from the
Case and released above the top came to rest on that ledge. A pet climbing onto
the top was not tried.
