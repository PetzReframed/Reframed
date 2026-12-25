# Bubbles passed through block towers

A bubble drifting into the base of a [tower](../../toys.md#the-blocks) used to leave it standing. Only toys moving through the room's ordinary physics and the Red Toy Car could knock out a block this way.

The original checks each sprite in the room. `Block.toy` tests its speed, grabber and physics mode (RVAs `0x1877–0x1923`). The bubble has physics switched off but retains mode 1 and reports speed 1. An overlap with a base block gives it 50 to 74 percent of that speed in the bubble's launch direction. The wind can carry the bubble in a different direction.

[Bubbles](../../../../web/babyz/bubbles.mjs) now report their current frames together once per update in a visible room with a tower. [Blocks](../../../../web/babyz/blocks.mjs) use the same support and fall rules as for a rolling toy.

The [bubble tests](../../../../tests/babyz/bubbles.test.mjs) cover launch directions from the machine, tub and suit, hidden rooms and the final pop. The [block tests](../../../../tests/babyz/blocks.test.mjs) cover the upper row, a touch at the edge and a one-pixel overlap. The [installation comparison](../../../../tests/babyz/test_installed_blocks.py) checks the three launches and the routines that decide the hit.
