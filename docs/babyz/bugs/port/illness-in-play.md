# A baby could only catch a fever on loading

A baby with a dirty diaper could stay well through a long play session, even when the player never changed it. Leaving a baby very hungry or going a long time without holding or tickling the baby also had no effect on fever. The separate [chance on loading](../../illness.md#loading) still worked.

## What the original counts

`BabySprite::RunUpdate` receives a pointer `0x3b50` bytes into the baby. It saves that pointer at `0x5874b8` and subtracts `0x3b50` to call a baby method at `0x58756f–0x587587`. Searching only for offsets from the whole baby missed the increments at `0x5874ea–0x58754d`.

| From the baby | From the update pointer | What advances each update |
| --- | --- | --- |
| `0x46f8` | `0xba8` | Time since the baby was held or tickled. The held state (`0x539cb1`) and state 49 (`0x5ccde7`) reset it to zero. |
| `0x46f0` | `0xba0` | Time in a dirty diaper, while positive. `SetDiaperStatus` starts it at one on first soiling and clears it on changing or removing the diaper (`0x590c0c–0x590c3d`). |
| `0x46f4` | `0xba4` | Time since a fullness check below 10, while positive. The first such check sets it to one. Only a check above 10 that skips the food request clears it (`0x55a5e6–0x55a65a`). |

Fullness 10 preserves either state. At 11 through 29 a successful 5 percent request also preserves the count. Fullness 30 or higher always clears it. The hunger check follows [the illness check](../../illness.md#the-illness), so it cannot prevent a fever already due on that pass.

`HandleSickness` checks a baby with zero fever once per biorhythms block. Any count **above 25,200** sets fever to one and sets the sick byte at `PetzInfo + 0x95480`. The same call then advances the fever to two (`0x55ae63–0x55aee0`). The [Thermometer](../../toys.md#the-thermometer) reads this value. The usual medicine and tiredness rules apply.

## In the house

[Entry playback](../../../../web/babyz/entry-playback.mjs) keeps the last hold or tickle and the start of each active condition on the baby's own update clock. The counters travel with that baby. The delay before appearing in a room counts, but the illness check waits for the biorhythms block. Time away, including time left behind in the crib, adds nothing. A new load starts fresh counters. A saved dirty diaper starts its count at one before the first update (`0x58cbd5`). The resulting fever and sick byte follow the usual [save rules](../../save-layout.md#illness-in-an-existing-file).

## Checks and limits

The [generated baby cases](../../../../tests/babyz/idle-goal.test.mjs) advance the update clock to test the boundary, room changes, time away, a pickup with a dirty diaper, tickling and both request outcomes at fullness 11. The [installation comparison](../../../../tests/babyz/test_installed_sickness.py) checks the pointer adjustment, increments, starts, resets and fever branches in the fingerprinted `Babyz.exe`. The installation's alternate `Babyz_petzabackup.exe` compares against 100,800 at `0x55accc–0x55acea`. The comparison covers only the main executable. The timing has not been measured in a running original game.
