# The Watering Can missed loose room toys

Holding the spout over a Spoon, meal jar, bowl, Record or Record Player could leave the can upright and silent. A Rubber Ducky sitting on a high chair could start the stream by itself.

The [can](../../../../web/babyz/intercom.mjs) asks the room which toys the water overlaps. The [Kitchen](../../../../web/babyz/spoon.mjs) reports the current Spoon and food frames, including the shorter picture of a partly empty jar. The [music player](../../../../web/babyz/records.mjs) reports its body and each loose disc. A mounted disc belongs to its player. Toys on a tray, in a crib or bath, or held by a baby belong to those hosts. The room skips them.

## Original rule

`Sprite_WCan::RunUpdate` at `0x6aa9a8` lists the room's direct sprites with flags zero. The toy test at `0x6aabf7` uses slot `+0x30`. Slot `+0x38` supplies the draw rectangle. The [installation checks](../../../../tests/babyz/test_installed_garden.py) follow both slots to the imports of `ToySprite::GetIsToyz` and `XSprite::GetDrawRect` in the Spoon, all six meal containers, Record and Record Player modules.

## Checks

The [garden test](../../../../tests/babyz/garden.test.mjs) puts the same Ducky under the spout inside a host and on the floor. The [Kitchen tests](../../../../tests/babyz/kitchen-spoon.test.mjs) check a meal after a dip and a Spoon in another room. The [music tests](../../../../tests/babyz/records.test.mjs) check a loaded player, a stored record and a loose one in the Nursery. Touching an edge alone starts no pour.
