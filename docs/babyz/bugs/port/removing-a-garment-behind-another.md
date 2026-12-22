# Removing a garment behind another

In the Clothes Closet, pressing the front of a hat could take off the glasses behind it. This happened when two parts that started at different depths reached the same depth. The drawing kept their earlier order, while the hit test started from the order of the balls in the model.

The original reads the [draw order](../../live-drawing.md#the-orders-threshold) from front to back. `XBallz::HitTestForClothes` starts at the last slot, looks up each ball at `+0xbac4` and steps backwards (`0x48a1b9–0x48a1e2`). It takes the first eligible clothing ball within the supplied margin (`0x48a32d–0x48a378`).

[Live drawing](../../../../web/babyz/live-models.mjs) now supplies the displayed order to the hit test whenever the pose appears. Even a pose measured ahead of time needs its hit order refreshed. [Taking off a garment](../../clothing.md#taking-clothes-off) still starts the next drawing with a fresh order because the number of balls can change.

The [clothing test](../../../../tests/babyz/clothing.test.mjs) puts a hat in front of glasses, brings both to equal depth, then removes them in the order shown. The [installation comparison](../../../../tests/babyz/test_installed_clothing.py) checks the original instructions. The overlap is generated. No live session in the original game was compared.
