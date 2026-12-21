# Standing practice at stage six

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby that stands up at movement stage 6 can keep balancing indefinitely. A fall is what normally ends a walking attempt and gives the baby a chance to learn. The stage 6 routine never chooses one.

**Evidence.** In plan 42 a baby that reaches script state 47 with movement stage 6 or higher passes from standing to walking (`0x59c0b4–0x59c0d2`, `0x579909`). State 52 clears byte `0x7568` on entry (`0x59cf3e`). When an action ends, a clear byte skips the gain and completion checks (`0x59d366–0x59d415`). The jump table at `0x59dd15` sends stage 6 to `0x59d454`. That branch picks balance 473 or 509 and jumps at `0x59d5ae` to queue the action. Only the branches for stages 7, 8 and 9 set the byte for a fall (`0x59d625`, `0x59d73d`, `0x59d88b`).

The standing gain stops at 6 (`0x59c124`). The daily movement gains apply at stages 0 and 1 (`0x44a170–0x44a1f6`). The [instruction comparisons](../../../../tests/babyz/test_installed_locomotion.py) find eleven calls through the development setter at slot `+0x628`. Only daily growth, standing and walking pass skill 0 (`0x44a1f6`, `0x59c181`, `0x59d3f1`). The helper that can set the same flag for an offscreen baby (`0x53dcdb`) has callers only in the metascript and look-around states. No route to stage 7 from stage 6 emerged from these routines. This analysis follows the code, without timing a session in the running original.

**In the house.** [Playback](../../../../web/babyz/entry-playback.mjs) keeps the original balances and calls to the player. During that stage 6 loop a primary press can lift the baby. After each balance the house gives way to a waiting goal. At the plan's retry threshold of 30 seconds (`0x579917–0x579981`) the [port fix](../port/stage-six-movement.md) allows one chance at a walking fall. Only completing that fall can earn a stage.
