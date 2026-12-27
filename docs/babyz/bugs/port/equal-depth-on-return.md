# Overlapping toys traded places on a return visit

[Documentation](../../../README.md) · [Babyz](../../README.md) · [Room layers](../../rooms.md#the-draw-order-on-the-pages)

Pick up a ball and let go over a doll at the same depth. Visiting a different room and returning could put the doll on top again. The page sorted the toys in document order each time.

The [room](../../../../web/babyz/draw-order.mjs) now keeps its last order for ties. The full sort on entry still moves overlapping toys when their depths differ. Babies coming back into the room join the list after the drawings that stayed there.

The [round trip](../../../../tests/babyz/draw-order.test.mjs) checks both the tie and a one-pixel change. The [original comparison](../../../../tests/babyz/check_original_layers.py) checks the sort with and without overlap marks.
