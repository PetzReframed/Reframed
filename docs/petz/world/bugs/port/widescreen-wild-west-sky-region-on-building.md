# The sky region covered the building front in the widescreen restored Wild West

[Documentation](../../../../README.md) | [World](../../README.md) | [Widescreen playrooms](../../extended-rooms.md#activity-regions)

In the widescreen restored Wild West, region `6`, which the Room geometry
overlay labels "Sky and cloud watching", also covered the top of the right side
extension. The picture shows the building front there up to its top edge, and
no sky.

The [region extension](../../../../../web/petz/native-wide-room-regions.js)
continues the sky of a room into both side extensions. The sky rectangles that
begin furthest left go on to the left, and those that end furthest right go on
to the right. The Wild West has one sky rectangle, `[0, 0, 279, 109]`. It ends
at the building, 745 columns before the old right edge. It was still the
rectangle that ended furthest right, so the right side extension received
`[1024, 0, 1472, 109]` over the building.

The Wild West's sky now continues to the left only, as `[-448, 0, 0, 109]`,
where the widescreen picture shows sky above the fence. The other rooms with
sky keep both sides. Classic restores the original region.

The check in
[native-wide-room-wild-west.test.mjs](../../../../../tests/petz/native-wide-room-wild-west.test.mjs)
builds the restored Wild West with its authored regions in an asset-free source
fixture. Region `6` keeps its original rectangle and gains the left one only.

In a desktop browser, with the game loaded from the source server and the
restored rooms shown in widescreen, the game's region `6` held the original
rectangle and the left one. The Room geometry overlay drew the sky over the
left side extension and over the original's sky, and nothing over the building.
What a pet does in the region was not tried.
