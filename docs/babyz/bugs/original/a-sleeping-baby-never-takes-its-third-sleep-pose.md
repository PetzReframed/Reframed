# A sleeping baby never takes its third sleep pose

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The baby's byte `0x760d` chooses a third way to sleep, action 576, and a head turned the other way, but both draws that set it test a percentage below 0, so the byte is never set and the baby never sleeps in that pose. This page gives the defect, its evidence and why the port keeps it.

**Defect.** Two routines set the byte when a baby lies down to sleep:

- `BabyStateInCrib::Execute` (VA `0x5c7fff`), taking up the asleep status of the cursor's crib list, sets it to `(rand() >> 2) % 100 < 0` (`0x5c822d–0x5c824e`). The test is `test edx, edx` followed by `setl al`, and the remainder of a non-negative number is never below 0.
- `BabySprite::HandleSleepScripts` (VA `0x53e9c8`), when action 566 goes on to lie on the back, sets it to `percentChance(0)`, which no draw passes (`0x53eadf–0x53eaf8`).

Each sleep path sets the byte just before it reads it, so the sleep's readers always take their other branch. `HandleSleepScripts` sends action 568 to 574, never to 576, and the crib's asleep status picks 575 or 574, never 576 (`0x5c82a9–0x5c82f3`). Action 576 plays action 489 two to five times and then at a 20 percent chance action 490 ([the crib's actions](../../sleep.md#in-the-crib)). `HandleSleepCues` turns the head by `rand2(−50, −35)` for a set byte and by `rand2(25, 35)` otherwise, at cue 0 of the lie-downs (VA `0x53e64d`). Other states use the byte for flags of their own: `BabyStateHeld` sets it on entry, and the hand feeding, the spoon's bite and the picture book set and clear it.

**Effect.** A sleeping baby lies on its back with action 476 or on its tummy with 485, and its head turns by `rand2(25, 35)` in each lie-down. Actions 489 and 490 and the other turn are never seen.

**Port.** The prepared Nursery keeps the original: [entry playback](../../../../web/babyz/entry-playback.mjs) never chooses 576, and the preparer leaves out the frames of 489 and 490. The [crib comparison](../../../../tests/babyz/test_installed_crib.py) pins the bytes of both draws and of the branch that would choose 576, and reads 576's script in the installed `BABY` script.
