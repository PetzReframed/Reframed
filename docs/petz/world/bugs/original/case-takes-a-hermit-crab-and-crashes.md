# The Case takes a Hermit Crab it cannot show, and the game crashes

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Case accepts a Hermit Crab although the crab has no away strip, and pressing its row then makes the game fault. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The Hermit Crab (`Sprite_Crab`) loads no away strip: its InitToyResources
(`497730`) is ToySprite's (`4eb900`) without the `_Away` film, so `+3c60` keeps
the 0 the ToySprite constructor stores (`4eb872`). Yet it keeps ToySprite's
GetCaseable (`+144`, `+365d` set), and its LoadInfo flags (3) let Case Host
`+14` (`4e2560`) take it, so a crab dropped on the open Case goes in. Its row
then has no picture: the Case draws a row's `AwayA` frame from the row's
downloaded strip, and the crab's has no frames, so the slot stays empty. Pressing the row adds
the crab to the Case Host first (`4cdf00`). ToySprite::Added (`4ebdb0`) then
refreshes it (`4a7f70`), which runs the Case's FixRects (`4e26c0`). FixRects
asks every Case child for its away frame (`+2cc`, `4ebbe0`). GetCommentIndex
(`435010`) then reads the missing strip's `+148` and the game faults. It is the
only toy that can go in the Case without an away strip: the balloons, the
flying bugs and the Treasure Chest have none either, but their LoadInfo flags
keep them out of the Case. The crash was met in play. The crab is also one of the Beach's temporary sprites:
KillTempAlpo (`100035c0`) deletes the one it keeps in `+ca4` when the Beach is
left. When the Case took that crab, `+ca4` still pointed at the deleted sprite:
the port's checked heap reported the freed read before the fix. This was not
tried in the original game.

The port refuses the crab at the Case, as the Case refuses those other toys.
This is a design choice of the port: only the empty shells go in the Case; the shell
with a crab in it does not.
[The Case drop test](../../../../../web/petz/native-case-drop-target.js)
treats it as not caseable, so a crab dropped on the Case stays in the room.
[Case Host +14](../../../../../web/petz/native-case-host-add.js)
and the pet basket helper's copy of its gate return 0 for it. Cleanup, the
Wicker Basket, the Surprise, the Marble Vase and the Hole therefore leave the
crab in the room, as they leave any toy the Case refuses. "Unlock supported
toys" no longer lists it. The empty shells (`Sprite_Shel`: Green, Purple, Red
and White Shell) have away strips and still go in and show their picture.
A crab row that a save already holds is kept. Pressing it still puts a crab on
the cursor; [the Case placement](../../../../../web/petz/native-toy-case-placement.js)
leaves a toy with no away strip unplaced, so the crab comes out and is moved
into the room in the same step. It cannot go back in.
[Regression tests](../../../../../tests/petz/native-case-inventory-original.test.mjs)
drop a Hermit Crab on the Case and hand it to Case Host +14 (both refuse it),
then take a crab out of an older save's row and drop it on the Case again.
`tests/petz/browser-cheat-inventory.test.mjs` keeps it out of the unlock list,
`tests/petz/native-toy-case-placement.test.mjs` covers the empty strip, and
`tests/petz/test_native_case_inventory.py` pins the call chain, the unguarded read,
the crab's resource body and its module flags.
`tests/petz/check_browser_native_case_shells_crab.py` (both runtimes) drops the
Beach's own crab on the Case and it stays on the sand. Each shell goes in and
draws in its slot, and an older crab row still comes out but is refused.
Cleanup leaves the crab out. After a reload the shells still draw and come out.
`tests/petz/check_browser_reported_pet_case_crashes.py` presses an older save's crab
row on the production page. Save formats are unchanged.
