# Standing practice at stage six

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby that stands up at movement stage 6 can keep balancing indefinitely. A fall is what normally ends a walking attempt and gives the baby a chance to learn. The stage 6 routine never chooses one.

**Evidence.** In plan 42 a baby that reaches script state 47 with movement stage 6 or higher passes from standing to walking (`0x59c0b4–0x59c0d2`, `0x579909`). State 52 clears byte `0x7568` on entry (`0x59cf3e`). When an action ends, a clear byte skips the gain and completion checks (`0x59d366–0x59d415`). The jump table at `0x59dd15` sends stage 6 to `0x59d454`. That branch picks balance 473 or 509 and jumps at `0x59d5ae` to queue the action. Only the branches for stages 7, 8 and 9 set the byte for a fall (`0x59d625`, `0x59d73d`, `0x59d88b`).

The standing gain stops at 6 (`0x59c124`). The daily movement gains apply at stages 0 and 1 (`0x44a170–0x44a1f6`). These [instruction comparisons](../../../../tests/babyz/test_installed_locomotion.py) explain why [standing practice](../../autonomous-play.md#standing-practice) alone cannot establish a route from 6 to 7. Other ways to change the stage remain unverified. This analysis follows the code, without timing a session in the running original.

**In the house.** [Playback](../../../../web/babyz/entry-playback.mjs) keeps the original balances and calls to the player. During that stage 6 loop a primary press can lift the baby. After each balance the house also gives way to a waiting goal, or ends practice once the plan has run for 30 seconds. This uses the plan's own retry threshold (`0x579917–0x579981`), which the original normally checks after a walking fall. Leaving the loop never awards a stage. [Generated tests](../../../../tests/babyz/idle-goal.test.mjs) cover pickup, a tired baby wanting to sleep and a quiet room.
