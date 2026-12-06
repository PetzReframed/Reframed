# A darker last row and first column outlined the old frame in the widescreen Arabia room

The widescreen restored Arabia room showed a thin dark line in its floor along the
original picture's bottom edge and another down the floor part of its left edge. This
page gives the cause, the fix and its checks.

The last row of the original 1024 by 768 picture is darker than the three rows above it
across its whole width. With the dark joint lines between the slabs left out, its mean
brightness is 144.9 against 175.2, and it is 19 to 36 darker in every stretch of 64
columns. From row 488 down, where the left wall ends and the floor begins, the first
column is darker than the three columns beside it. Its mean brightness there is 170.0
against 190.9, and it is 17 to 24 darker in every stretch of 48 rows. Above row 488 the
column runs down the wall and is not darker. At the edge of the Classic view this goes
unnoticed. In the wider room the row and the column lie inside the floor, so they drew
the old frame whatever artwork surrounded them.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-arabia.jxl)
carries replacements for those pixels and marks the ones that change with alpha. Each
replacement continues the floor and its joint lines across the old edge and has a colour
of the original picture. The [room compositor](../../../../../web/petz/native-wide-room.js)
draws marked pixels over the original picture for this room and keeps every unmarked
pixel of the original. The first pixel of the picture stays unmarked. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses an Arabia picture that
differs from the original anywhere but in its last row and in its first column from row
488 down. The [night picture](../../../../../resources/shared/widescreen/wide-p4-arabian.jxl)
is shown whole and carries the same replacements, relit. Classic keeps the original
picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that
marked pixels of the last row and of the first column replace the original by day, that
an unmarked pixel keeps it, that the rows below the original come from the artwork, that
the night picture is drawn whole, and that a file without marks changes nothing. The
packer was run on the installed pictures. It refused a daytime picture with one other
original pixel changed, one with the first pixel changed, one with a pixel of the row
above the last row changed and one with the first column changed one row above row 488.
The compositor was also run on the installed artwork and the original picture. In the
resulting daytime room 1,270 original pixels differ, 1,009 in the last row and 261 more
in the first column from row 488 down. With the joint lines left out, the last row has a
mean brightness of 176.0 against 175.0 in the three rows above it, and it stays within
10.7 of them in every stretch of 64 columns. From row 488 to row 766 the first column
has 191.8 against 190.9 in the three columns beside it, and it stays within 6.1 of them
in every stretch of 48 rows. The night picture replaces the same 1,270 pixels in the
middle of the relit picture. Its last row has 173.7 against 172.8 and its first column
181.7 against 181.2. These are component checks. The room has not been checked in
browser gameplay.
