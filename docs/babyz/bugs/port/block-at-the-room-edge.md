# A block near a room edge could be one pixel out

A block released near the top or left edge can have its center just outside the room. The game checks for a stack before clipping the release position. Rounding an odd frame's center before moving it into the room shifted the contact area by one pixel when the center crossed zero.

The [stacking rules](../../../../web/babyz/blocks.mjs) now round the center of the drawn frame in room coordinates and the center of its cropped rectangle in filmstrip coordinates. Both round toward zero. The [generated tests](../../../../tests/babyz/blocks.test.mjs) include a frame crossing both edges.

The [original comparison](../../../../tests/babyz/check_original_layers.py) starts just after the filmstrip lookup in `GetBlockPhysicsRect` at `0x555063`. It supplies each of the 53 distinct rectangles from the twelve block designs and a translated drawing. All 848 measurements matched at sixteen positions per rectangle. This compares geometry in isolation. It does not replay a drag in the original game.
