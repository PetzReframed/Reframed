# A Surprise lid left out of its present can never be put away

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

In the original, a Surprise lid lifted out of its present can never be put away: the Case refuses it, so Cleanup cannot remove it either. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The Surprise's present (`Sprite_Pres_W1`) owns its lid (`Sprite_PLid_W1`) and
Bubble Maker only by holding them in its Host. When the present goes into the
Case, Case Host +14 (`Sprite_Case::MoveAlpoInside`, `4e2560`) deletes it, and
its Host deletes what is still inside it and clears its `OnceOnly` option, so
the next present taken out of the Case is filled again with a new lid. A lid
that was lifted onto the floor is not inside the present, so it stays in the
room. `PutStuffInShelf` (`4a10e0`), which keeps a lid with its present, is
called only by `Sprite_Hole::InitHole` and `Sprite_Cabn::MoveAlpoInside`, never
by the Case. The original game was confirmed to do this.

- **The Case refuses the lid:** `4e2560` first requires LoadInfo bit 1
  (`+39a8 & 2`, `4e2569..4e2575`) and otherwise returns 0. The Surprise's
  LoadInfo flags are 3 for the present and 1 for the lid, Bubble Maker and
  bubble.
- **Cleanup cannot remove it:** the lid is caseable (`4a0960` sets `+365d`),
  so `CleanUpPlaypen` (`4e2f70`) hands it to Case Host +14, which refuses it.
  The lid is saveable, so the unsaveable pass keeps it too.
- **The intended order never applies:** Sprite_Pres and Sprite_PLid declare a
  non-const `GetCleanUpOrder` at `+2ec` (2 at `4932b0`, 3 at `4cd1e0`). It hides
  AlpoSprite's const `GetCleanUpOrder` at `+1c4` (`4206f0`, `+3b98`), which is
  the one CleanUpPlaypen calls, instead of overriding it.

[Case Host +14](../../../../../web/petz/native-case-host-add.js)
now admits a Surprise lid that is not on a present, through the normal
admission tail: `+6c(1)`, and the drop sound `+2a8(1,-1)` when the player drops
it. The lid gets no row of its own, because the row still requires the LoadInfo
bit; the present's row brings a new lid back. A lid on its present is refused
as before. Options > Cleanup now puts a stray lid away, and so does dropping it
onto the Case. The Bubble Maker later got the same fix (see
[its page](bubble-maker-can-never-be-put-away.md)).

`tests/petz/native-surprise-lid-case.test.mjs` runs the real Surprise objects
through a real Case and CleanUpPlaypen. `tests/petz/test_native_surprise_lid_case.py`
pins the gate, the LoadInfo flags, the cleanup calls and the hiding
`GetCleanUpOrder`. `tests/petz/check_browser_native_surprise_lid_case.py` lifts the
lid, drops the open present into the Case and chooses Cleanup with real input
in the worker runtime. Before the fix the lid was still in the room; after it
the lid is gone, no Case row is added, the next Surprise comes with a new lid,
and a second stray lid dropped onto the Case by hand is put away.

Save layouts are unchanged: no Case row or option is written for the lid, and a
stray lid in an existing room save loads as before and can now be put away.
