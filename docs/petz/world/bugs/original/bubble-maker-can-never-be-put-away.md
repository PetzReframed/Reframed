# A Bubble Maker taken out of its present can never be put away

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

In the original, a Bubble Maker dragged out of its Surprise present can never be put away, for the same reason as the lid. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The Surprise's Bubble Maker (`Sprite_Bubl_B1`) has the
[lid's gap](surprise-lid-can-never-be-put-away.md).
GetSprite selector 2 (`10002866..1000288b`) makes it Baskable, Caseable,
Holeable and Presable (`+365c`, `+365d`, `+365e`, `+3660`), and AlpoSprite's
constructor (`4a68f1`) makes it saveable. Its LoadInfo flags are 1, without the
bit that Case Host +14 (`Sprite_Case::MoveAlpoInside`, `4e2560`) requires. A
Bubble Maker that the player drags out of an open present therefore stays in
the room for good.

- **Cleanup cannot remove it:** CleanUpPlaypen (`4e2f70`) hands it to Case
  Host +14, because it is caseable (`+144`, `AlpoSprite::GetCaseable`
  `4205b0`). The gate refuses it (`4e2569..4e2575`, return 0 at `4e26b1`). It
  is saveable (`+178`, `420680`), so the unsaveable pass keeps it too. Only its
  bubbles, which are unsaveable, are removed.
- **Dropping it onto the Case does nothing:** the Case's drop test (`4e20f0`)
  asks the same `+144` (`4e2171`) and takes the drop. Case Host +14 then
  refuses the maker, and it stays where it was dropped.
- **Stray makers pile up:** Cleanup puts the present itself away, and the
  present is deleted with whatever is still inside it. The next present taken
  out of the Case is filled again with a new Bubble Maker. Every stray maker
  keeps pumping and blowing bubbles from the shared 40-bubble budget.

This is from the original code. The lid was confirmed in the original game; the Bubble Maker was not, and gets the same
fix because its code is the same.

[Case Host +14](../../../../../web/petz/native-case-host-add.js)
now admits a Bubble Maker that is not inside a present, through the same
admission tail as the lid: `+6c(1)`, and the drop sound `+2a8(1,-1)` when the
player drops it. It gets no row of its own, because the row still requires the
LoadInfo bit, and the present's row brings a new Bubble Maker back. A Bubble
Maker inside a present is refused as before, so a present's own contents are
unchanged. Options > Cleanup now puts a stray Bubble Maker away, and so does
dropping it onto the Case. The fix is in Case Host +14 itself, as the lid's is.
A stray Bubble Maker that another holder hands to the Case (a basket's or
hole's `+1cc`, or the Marble Vase) is therefore also put away, where the
original put it back in the room.

`tests/petz/native-surprise-lid-case.test.mjs` runs the real Bubble Maker through a
real Case and CleanUpPlaypen. Before the fix the maker survived Cleanup; after
it, the maker is deleted, no Case row or option is written, and one inside its
present is still refused. `tests/petz/test_native_surprise_lid_case.py` pins the
maker's flag bytes, its `+144`, `+178` and `+1c4` thunks to the EXE getters,
the saveable default and the drop test's `+144` call.
`tests/petz/check_browser_native_surprise_bubble_maker_case.py` uses real input on
the production page in both runtimes. It lifts the lid, drags the Bubble Maker
out and chooses Cleanup. Before the fix the maker was still in the room
(worker runtime, against the unfixed Case Host +14). After it, the maker is
gone, no Case row is added, and the next Surprise comes with a new Bubble Maker.
That one, dropped onto the Case by hand, is put away too.

Save layouts are unchanged: no Case row or option is written for the Bubble
Maker, and a stray Bubble Maker in an existing room save loads as before and
can now be put away.
