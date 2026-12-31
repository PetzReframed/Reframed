# The baby forgot which food it was chewing

Lift a baby just after a spoonful, put it back in the high chair and offer a different food. If the baby spat out the first bite, no food came out. If it tried to take that bite back in its hand, there was no serving to pick up.

[Entry playback](../../../../web/babyz/entry-playback.mjs) kept the food kind with the old chair state. A baby eating a snack from its own hand kept only the flavor and chew count. The [Kitchen](../../../../web/babyz/kitchen-fridge.mjs) needs the food kind to choose the serving's drawing and color.

The original keeps a chewing sprite until the [swallow](../../feeding.md#spoon-and-hand-feeding) or an interruption. The baby now carries the food kind with the bite. A new offer leaves that bite alone. A spoonful still has [flavor 13](../original/a-spoonful-loses-the-flavor-of-its-food.md).

The [spoon tests](../../../../tests/babyz/kitchen-spoon.test.mjs) interrupt a banana spoonful with peas and check both [ways the food can leave the mouth](../../feeding.md#when-food-leaves-the-mouth). The [tray test](../../../../tests/babyz/kitchen-feeding.test.mjs) checks that the baby remembers a cookie through its first bite.
