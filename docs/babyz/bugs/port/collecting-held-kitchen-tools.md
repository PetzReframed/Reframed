# A baby gathering toys skipped a held Spoon or Milk Bottle

A baby could [collect a ball from the player's hand](collecting-a-toy-from-the-hand.md) but could only collect a Spoon or Milk Bottle from the floor. The Kitchen draws these tools separately. The search included only loose copies, and the Kitchen refused to pass a held copy to a baby.

In the original, a toy in the cursor's grip stays in the room (`0x640643–0x640745`). The [gathering goal](../../autonomous-play.md#gathering-toys) looks for toys up to size 99 more than 100 pixels from the pile (`0x58eb1d–0x58ec75`). The [two tools](../../feeding.md#reaching-for-the-tray) both have size 55 to 65.

[Entry playback](../../../../web/babyz/entry-playback.mjs) remembers the grip it found. The [Spoon](../../../../web/babyz/spoon.mjs) reserves that grip during a bite and the [Milk Bottle](../../../../web/babyz/milk-bottle.mjs) reserves it while a baby drinks. If the player grabs the tool again, the old reach cannot take it. A successful [handoff](../../../../web/babyz/kitchen-fridge.mjs) releases pointer capture without dropping the tool. Lifting the finger or mouse button then leaves the tool with the baby.

The [generated baby cases](../../../../tests/babyz/idle-goal.test.mjs) cover the trip to the pile, another grab and feeding during the reach. The [Kitchen controls](../../../../tests/babyz/kitchen-spoon.test.mjs) exercise both tools through feeding, transfer and release. The [installation comparison](../../../../tests/babyz/test_installed_goal_manager.py) checks the original search and pickup instructions. The timing of a second baby's reach during feeding has not been compared with the running original.
