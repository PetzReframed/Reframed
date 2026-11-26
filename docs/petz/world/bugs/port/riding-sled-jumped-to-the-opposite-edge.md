# A riding Sled jumped to the opposite screen edge on every move

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The Sled's move read the Shell's screen rectangle by field offsets where the Shell record names its fields, so the right edge read as 0 and a riding Sled jumped to the opposite screen edge on every move. This page gives the failure and its cause.

This run found a port defect, now fixed: the Sled's move (`Sprite_Sled_X1`)
read the Shell's screen rectangle (`+2ac`) by field offsets, but the Shell
record names it left/top/right/bottom. The right edge read as 0, so the riding
Sled jumped to the opposite screen edge on every move.
