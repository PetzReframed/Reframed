# A baby brought toys to the player in silence

A baby that knew a toy's name could say it when [offering the toy to a playmate](../../autonomous-play.md#bringing-a-toy-to-a-playmate). When [bringing it to the player](../../toys.md#bringing-the-toy-to-the-hand), the baby always skipped the word and the look before putting the toy down.

In the original, phase 4 of play sends the baby to the cursor with plan 2 (`0x54b70e`). The plan prepares the word before the approach. At the destination, the check for a baby at `0x56930c` skips event 26 for the cursor. The jump at `0x569316` lands on the instruction that selects step 4 (`0x569348`). Both recipients can hear the word. For the cursor, each watch gives a 90 percent chance of looking at the player and otherwise follows the pointer (`0x52d58a–0x52d5d7`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) now uses the same word and repeat decisions for both recipients. Only a playmate gets the invitation and the final gesture. Taking the toy during a word ends the offer in the house. The original checks for an empty grip during the approach (`0x56922e`). Its response to a tug during a later repeat has not been checked in the running game.

[Goal tests](../../../../tests/babyz/goal-manager.test.mjs) cover calling on the way, repeating, going straight to the drop, watching the toy afterwards and losing it during an offer. [Room tests](../../../../tests/babyz/idle-goal.test.mjs) cover word strength, both tones and following a moving pointer. [Installed checks](../../../../tests/babyz/test_installed_toys.py) compare the original branches.
