# The widescreen Beach's left floor began at the umbrella's foot

[Documentation](../../../../README.md) | [World](../../README.md) | [Widescreen playrooms](../../extended-rooms.md#activity-regions)

In the widescreen restored Beach the left extension shows open sand up to the
crest of the near dune. Pets could not walk on the upper 70 to 80 rows of that
sand, and a toy dropped there fell to a line far below the crest.

A side extension takes its floor from the room's nearest authored floor
column. The Beach's first 28 columns stand under the umbrella. Their floor
begins at the foot of the pole, at row 264, so that nothing stands behind the
umbrella. The left extension copied that row although no umbrella stands
there. The right extension copies row 208, which runs along the fence feet and
needed no change.

The [region extension](../../../../../web/petz/native-wide-room-regions.js)
now gives the left extension its own floor profile through the
[surface-map extension](../../../../../web/petz/native-wide-room-surface-map.js).
Counted outwards from the old edge, the floor climbs in nine steps of 8 rows
per 8-pixel column from row 256 to row 192. That is the slope the authored map
has on the other side of the umbrella. It then runs at row 184 below the crest
and at row 192 for the last 88 pixels, where the crest is lower. The authored
columns keep their values, and Classic and the stock Beach are unchanged.

Footsteps read their material from the copied column as well, and above row
264 that column is sky. The
[surface lookup](../../../../../web/petz/native-alpo-event-sound.js) now gives
added floor above the copied column's floor that column's floor material, so
the added sand takes footprints and sounds like the rest of the sand. The
bounce lookup still reads the copied column at the point's own row. Sand and
the sky behind it both stop a bounce, so the Beach shows no difference there.

The three checks in
[native-wide-room-beach-floor.test.mjs](../../../../../tests/petz/native-wide-room-beach-floor.test.mjs)
pass in an asset-free source fixture with a floor map that has the Beach's
umbrella, dune and right-edge heights. They cover the floor height at each
step of the left extension, the unchanged authored columns and right
extension, the lowest floor under a toy's width, the night and overcast keys,
the material above and below the new floor line, the return to Classic and the
stock Beach. The floor line was also drawn over a fresh decode of the installed
daytime picture and runs below the crest along the whole left extension. The
floor was not tried in a browser.
