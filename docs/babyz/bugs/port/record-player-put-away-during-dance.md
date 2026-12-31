# Babies kept reacting to a stored Record Player

Putting the Record Player in the Toy Chest or a Kitchen cabinet stopped the song. A baby could keep dancing and then turn to watch the empty spot where the player had been.

In the original [reaction to music](../../autonomous-play.md#reacting-to-music), plan 7 checks `IsSpriteInContainer1` during each running step. A player inside a container ends the plan before the singing and emotion draws (`0x56b478–0x56b49b`). In the room, the end of a song starts a final watch on a multiple of 14 shell updates (`0x56b875–0x56b91c`).

[The Record Player](../../../../web/babyz/records.mjs) reports where it is now. A player taken out of storage can keep its old slot until the hand lets go, so checking the slot alone would also stop a reaction in the hand. [The baby](../../../../web/babyz/entry-playback.mjs) checks this location even during the final watch. To notice an ordinary song ending, the baby uses the shell clock, which keeps counting while the player holds the baby.

The [plan tests](../../../../tests/babyz/goal-manager.test.mjs) cover storage during the walk, the dance, listening and both watches, plus a song ending when the two clocks differ. The [Record Player tests](../../../../tests/babyz/records.test.mjs) cover storage and taking the player back out. The [installation comparison](../../../../tests/babyz/test_installed_music_goal.py) checks the plan's calls and timing instructions. The separate strong container test for ordinary toy play has its own rules.
