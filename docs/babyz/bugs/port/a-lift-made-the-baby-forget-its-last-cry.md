# A lift made the baby forget its last cry

Move a baby that just cried on the changing table straight into the tub. The baby used to wait through a whole new bath before wanting out. Only the couch remembered a cry across lifts, and only when the baby returned to the couch.

The original stores the frame of a cry to get out on the baby at `+0x51b0`. The table, high chair, couch, crib and bath all check that same frame (`0x5c4e96`, `0x5c7331`, `0x5c7a4c`, `0x5c896e`, `0x5c9b89`). They ignore values at or below zero. `GetSecondsSinceFrame` (`0x5d69f0`) divides elapsed updates by 14. A result below 30 lets the baby want out at the next completed action, even before the new wait ends. The usual chances still decide whether it cries.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now keeps this time for each baby through lifts and room changes. The [crib and bath tests](../../../../tests/babyz/nursery-crib.test.mjs) move a baby from the table to the bath at either side of the 420-update cutoff and let the time run out in the crib while the player is away. The [couch comparison](../../../../tests/babyz/test_installed_rooms.py) checks the original field and the [crib comparison](../../../../tests/babyz/test_installed_crib.py) checks the divisor.
