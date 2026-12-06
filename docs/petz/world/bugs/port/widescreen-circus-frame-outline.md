# A darker first column outlined the old frame in the widescreen restored Gypsy Circus

The widescreen restored Gypsy Circus showed a thin darker line down the tent along the
left edge of the original room rectangle, and a short one on the lit ground under the
town. This page gives the cause, the fix and its checks.

The first column of the original 1024 by 768 picture is darker than the column beside
it. On the tent, from the top of the picture to row 178, its mean brightness is 78
against 85. On the lit ground from row 313 to row 344 it is 62 against 67. In the
opening between them and on the floor below, the two columns differ by about one
level. At the edge of the Classic view this goes unnoticed. In the wider room the
column lies inside the tent and the ground, so it drew the old frame whatever artwork
surrounded it.

The [daytime widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-circus.jxl)
carries replacements for those pixels and marks them with alpha. Each one takes the
colour of the pixel beside it in the original's second column. The
[room compositor](../../../../../web/petz/native-wide-room.js) draws marked pixels
over the original picture for this room, as it does for
[the restored Back Yard](widescreen-back-yard-frame-outline.md), and keeps every
unmarked pixel of the original. An artwork file without marks leaves the whole
original picture in place. The compositor tells a marked file by the first pixel of
the room rectangle, which must stay unmarked. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) therefore refuses a Gypsy
Circus picture that differs from the original anywhere but in column 0 from row 1 to
row 178 and from row 313 to row 344. The night picture is a complete painting and
replaces the same pixels of its own first column. Classic keeps the original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks
that marked pixels of the first column replace the original, that an unmarked pixel
keeps it, that the night picture is used whole, that the Petz 5 Circus keeps its whole
picture, and that a file without marks changes nothing. The packer was run on the
installed pictures. It refused a copy with one other original pixel changed and a copy
with the first pixel changed. The compositor was also run on the installed artwork and
the original picture. In the resulting daytime room 134 original pixels differ, all in
that column and those rows, and the column's mean brightness matches the column
beside it on the tent (85) and on the lit ground (67). These are component checks. The
room has not been checked in browser gameplay.
