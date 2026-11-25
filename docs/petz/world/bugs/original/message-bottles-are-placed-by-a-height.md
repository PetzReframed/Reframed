# Message bottles are placed by a height

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original places the three message bottles with a height as their y coordinate, so a bottle lands near the top of the sand at the left edge instead of at a random point on the beach. This page gives the evidence in the original program and what the port does with it.

*Verified from the bytes; observed in the port.* InitTempAlpo places a toy
whose adjective 2 is `0x42` (only the three message bottles) at
`left + r%100` and `bottom - top - 50` of its fill rectangle: the second value
is a height, used as the y coordinate. On the standard screen that puts the
bottle near the top of the sand by the water, at the left edge, instead of at a
random point on the beach.
