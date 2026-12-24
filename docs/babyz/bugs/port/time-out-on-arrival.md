# Changing rooms could delay a baby's next skill

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

In [the original game](../../autonomous-play.md#the-development-stages), the baby gets a minute of play every 840 shell updates. The fifth minute can advance a skill. `BabySprite::RunUpdate` counts that minute at `0x587553` before it checks whether the baby is still hidden on arrival at `0x587c38`.

The [house](../../../../web/babyz/entry-playback.mjs) used to wait for the entrance animation to start. It now checks the minute during the arrival delay, too. A baby left in a crib in another room still misses any minute that passes there. Its crib clock keeps the next minute aligned when the player returns.

[Generated checks](../../../../tests/babyz/nursery-crib.test.mjs) put the fifth minute at the start of the delay and one update later. They also return to the crib on either side of a minute. The [development](../../../../tests/babyz/test_installed_locomotion.py) and [travel](../../../../tests/babyz/test_installed_travel.py) comparisons check the original routines.
