# South Seas never buries its treasure

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original South Seas digs a hole only at a point inside its region 0, which it never fills, so no doubloon, coconut or skull is ever buried. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified from the bytes; the port's unit test confirms the empty region.* On
every visit the South Seas' `MaybeMakeHole` (`10001d60`) counts the holes and
draws a 25% chance and a point, then digs only if the point lies inside the
scene's region 0. Its SetAdjRegion (`100019c0`) fills regions 4 and 6 and never
region 0, so the test always fails and no doubloon, coconut or skull is ever
buried. The fifth toy on its list, `\Resource\Toyz\Pirate Skull`, also lacks
its `.toy` extension and could not have loaded. The draws are still made.

The earlier game's South Seas Island has the same `MaybeMakeHole` and fills
region 0 with six rectangles, so there the treasure is buried (read from the
bytes; see [restored rooms](../../restored-rooms.md#the-south-seas-island)).
