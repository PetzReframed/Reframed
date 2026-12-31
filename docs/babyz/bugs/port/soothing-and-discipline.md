# Earlier scoldings and soothing lasted too long

An awake baby that heard **No** twice could still be much more likely to cry at the next correction several minutes later. Soothing could also accumulate for the entire cry, making it easier to reach the final stage.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now lowers each positive count by one every 420 shell updates. That is about 13 seconds at the requested interval. The check follows the game clock, so the first decrease can come soon after a correction. Changing rooms keeps the counts. A fresh page starts them at zero.

## Original behavior

`BabySprite::RunUpdate` tests shell frame `+0x67c` modulo 420 before the entry delay (`0x5879ed–0x587aaf`). The routine uses a pointer 0x3b50 bytes into the baby.

- Offset `+0x38f8` from that pointer is the count of corrections at `+0x7448`. If the next [No](../../voice-recognition.md#saying-no) brings the count to 1 or 2, an awake baby has a 6.75 percent chance of crying. At 3 or above the chance is 67.5 percent.
- Offset `+0x38fc` is the soothing count at `+0x744c`. If positive, the baby calls `DecrementSoothed(1)` through slot `+0x880`. It clears the frame at `+0x7450` even when some soothing remains (`0x52f6ce–0x52f70e`). A count of 10 can fall to 9 before [the cry](../../autonomous-play.md#crying-on-the-pages) checks whether to enter its final stage.

## Checks

[Generated babies](../../../../tests/babyz/idle-goal.test.mjs) hear the same correction on either side of a clock boundary and reach ten soothes on pickup. [Crib tests](../../../../tests/babyz/nursery-crib.test.mjs) compare a check that falls while the player is away with one on the first update back. [Installed checks](../../../../tests/babyz/test_installed_goal_manager.py) cover the clock, both positive-count branches and the clearing of the soothing time.
