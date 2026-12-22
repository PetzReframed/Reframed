# Standing practice waited too long after a pickup

After a baby tried to stand, time in the hand or in a crib in another room extended the wait before the next chance to practice. Holding a hand to help the baby balance could also bring a glance at the wrong moment.

**Original behavior.** When state 51 picks another action after the opening, it marks drama variable 7 (`0x59c6f7–0x59c702`). The variable allows one occurrence in 120 seconds of 14 shell frames each (`0x453b05–0x453b4e`). The mark comes from shell field `+0x67c` (`0x453567–0x45356d`). The goal's urgency check (`0x550401–0x55040c`) uses that same frame count. At exactly 1,680 elapsed frames the old attempt drops out of the count (`0x45374a–0x453766`).

**Port fix.** [Entry playback](../../../../web/babyz/entry-playback.mjs) uses the shared shell clock for both the mark and the next [standing practice](../../autonomous-play.md#standing-practice) check. When a hand is already helping, `HandleBeingHelpedToStand` tests that clock for a multiple of 14 or 28 before the baby looks at the player or straight ahead (`0x59de62–0x59deba`). The baby still needs enough energy, room to stand and a successful goal draw.

The [original comparisons](../../../../tests/babyz/test_installed_locomotion.py) check the clock, period and look choices. The [room tests](../../../../tests/babyz/idle-goal.test.mjs) separate the floor and shell clocks, try the goal at 1,679 and 1,680 frames and check the next mark and both look periods.
