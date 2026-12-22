# The Rattle went quiet in a baby’s hand

The [Rattle](../../toys.md) stopped checking for a shake when it came to rest. A baby could then pick it up and move it without making a sound.

The [toy update](../../../../web/babyz/intercom.mjs) now samples movement while the baby holds the Rattle. It leaves positioning to the baby and stops sampling once the dropped toy settles. The rounded distance between updates must exceed 25 pixels for a shake.

The [Rattle checks](../../../../tests/babyz/rattle.test.mjs) cover a pickup from the floor, a handoff from the player, movement on both sides of the threshold and a quiet stop.
