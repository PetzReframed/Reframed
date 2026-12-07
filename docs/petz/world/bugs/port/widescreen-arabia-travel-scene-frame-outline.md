# A darker last row and first column outlined the old frame in the widescreen Arabia travel scene

The widescreen restored Arabia travel scene showed a thin darker line along the right
half of the original picture's bottom edge and a fainter one down its left edge. This
page gives the cause, the fix and its checks.

From column 480 on, the last row of the original 1024 by 768 picture is darker and
greyer than the three rows above it. Its mean brightness there is 103.0 against 120.6,
and from column 512 on it is 12 to 24 darker in every stretch of 64 columns. From row
240 down, the first column is darker than the three columns beside it in stretches: by
about 8 from row 384 to row 527 and from row 672 to row 719, and by about 5 from row 240
to row 287. Over all those rows its mean brightness is 98.6 against 102.1. At the edge
of the Classic view this goes unnoticed. In the wider scene the row and the column lie
inside the desert, so they drew the old frame whatever artwork surrounded them.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-arabiatrn.jxl)
carries replacements for those pixels and marks the ones that change with alpha. Each
replacement continues the ground beside it and has a colour of the original picture.
The bush and the tuft that the left edge cuts keep their own pixels. The
[room compositor](../../../../../web/petz/native-wide-room.js) draws marked pixels over
the original picture for this scene and keeps every unmarked pixel of the original. The
first pixel of the picture stays unmarked. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses an Arabia travel
scene picture that differs from the original anywhere but in its last row from column
480 on and in its first column from row 240 down. The scene has one picture, shown in
daylight. Classic keeps the original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that
marked pixels of the last row and of the first column replace the original, that an
unmarked pixel keeps it, that the rows below the original come from the artwork, and
that a file without marks changes nothing. The packer was run on the installed picture.
It refused a picture with one other original pixel changed, one with the first pixel
changed, one with the last row changed one column left of the allowed stretch and one
with the first column changed one row above it. The compositor was also run on the
installed artwork and the original picture. In the resulting scene 884 original pixels
differ, 522 in the last row from column 481 on and 362 in the first column from row 241
down. From column 480 on, the last row has a mean brightness of 120.2 against 120.6 in
the three rows above it. In stretches of 64 columns from column 448 on it stays within
1.9 of them. From row 240 to row 766 the first column has 102.5 against 102.1 in the
three columns beside it. In stretches of 48 rows it stays within 3.9 of them, except
from row 288 to row 383, where the dark bush that the edge cuts stands beside the
column. These are component checks.

In a desktop browser, with the game loaded from the source server and the restored
rooms shown in widescreen, the scene shown on the way to Arabia had the same 884
replaced pixels and no other changed pixel of the original picture.
