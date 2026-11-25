# The clothes closet scrolls into empty shelves

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original clothes closet can be scrolled past its garments at both ends, where it shows bare shelves. This page gives the evidence in the original program, the port's correction and the checks that verify it.

In the original, the Salon's clothes closet can be scrolled past its garments
at both ends. `Sprite_CClo::RunClicks` (`4e5bf0`) steps the scroll column
(`+3ccc`, one column of three garments a step, every fourth update while an
arrow is held) and bounds it at `2 - columns` on the left and at
`rows / 3 - 1` on the right (the left arrow: `col - 1`, and if that is less
than `2 - [+3cf0]` it becomes `2 - [+3cf0]`; the right arrow: `col + 1`, and if
that is more than `[+3ca8] / [+3cf4] - 1` it becomes that). The closet shows
five columns, so its leftmost position, column -3, shows three bare columns
and then the first two columns of garments, and its rightmost position shows
the last full column in the first place and four bare columns after it. With
the 189 stock garments the ends are -3 and 62. `LoadClotData` (`4e6670`) starts
the closet in the middle, `(rows / 3) / 2 - columns / 2`, so the bare shelves
appear only when a player scrolls to an end. Drawing (`4e6e00`) and the cell
press skip positions below 0 or past the last row, so nothing fails; the
shelves are merely empty. The port reproduced this exactly.

Reframed stops the scroll where the garments stop (no more than one empty line at either end). The column runs from 0 to the
column that puts the last garment in the last shown column
(`ceil(rows / 3) - columns`, 58 for the stock closet), so the shelves are full
at both ends and no bare column is shown; zero was chosen over one because a
step is a whole column and a bare column tells the player nothing the missing
arrow does not. A closet with no more garments than one view does not scroll.
The closet's strip has only a normal and a pressed picture for each arrow, so
the arrow that can move nothing is not drawn. The same ends hold for the port's
mouse wheel and for a searched or filtered closet, whose view starts at its
first column whenever the query changes. The start position is kept inside the
corrected ends. Garments, their order, taking out and putting back, and the
saved list are unchanged. `world.nativeClothesClosetOriginalScroll` keeps the
original bounds for the record test.

`tests/petz/native-clothes-closet-filter.test.mjs` pins the original numbers with
that switch (189 rows: column -3 with three bare columns, column 62 with four,
both arrows drawn) and the corrected ones (0 and 58, every view full, the
blocked arrow absent, by arrows and by wheel; a last column that is not full; a
closet of 1, 14 or 15 garments; a filtered closet). The browser check
`tests/petz/check_browser_clothes_cabinet_filter.py` scrolls to each end with the
wheel and with the held arrow, with and without a search, on both runtimes, and
requires full shelves and the absent arrow there; see
[the closet checks](../../../testing/interface-controls.md#clothes-closet-wheel-search-and-kinds).

The toy Case was not changed. By its code its slider range is
`rows / columns - 1` (`+3e40`) and a drag or a wheel notch reaches rows 0 to
that range less one, so with its three shown columns its last position can
show at most one bare column; this was read from the code and not examined on
screen.
