# Food from an imported cabinet fell differently

Taking a Milk Bottle from a restored refrigerator could give it a different bounce. Restore kept the bottle's slot but lost the motion settings that a loose bottle kept on the floor.

The original cabinet reads a 736-byte record for each slot. At `0x65c317` it calls `FillAlpoInfo` before it moves the item into the cabinet. The loop at `0x5e2d6e` copies 39 adjectives, including friction, gravity, floor offset and elasticity. The [installed Kitchen comparison](../../../../tests/babyz/test_installed_kitchen.py) checks the call order.

The [reader](../../../../web/babyz/room-restore.mjs) accepts these fields for a class 0 toy when the name agrees with its saved type. The Milk Bottle uses 36, the Spoon 50 and jars and bowls 8. The [Kitchen](../../../../web/babyz/kitchen-fridge.mjs) keeps each set on its own shelf. It checks each value against the same limits as [loose food](../../../../web/babyz/crib-toys.mjs). A slot with only a name or all zeroes gets ordinary motion. A saved zero gravity alongside a valid bounce still works.

The [shelf tests](../../../../tests/babyz/kitchen-spoon.test.mjs) construct two bottles with different settings, a Spoon and a jar. They restore the cabinets, reopen the page, pick up each copy and cancel the pickup. They also cover incomplete and mismatched records. This checks the saved values through pickup. A side-by-side comparison of the resulting falls in a running original game is still open.
