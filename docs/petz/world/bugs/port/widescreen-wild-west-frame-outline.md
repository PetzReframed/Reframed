# A darker last row and first column outlined the old frame in the widescreen Wild West

The widescreen restored Wild West showed a thin darker line along the original
picture's bottom edge and a fainter one down its left edge. This page gives the cause,
the fix and its checks.

The last row of the original 1024 by 768 picture is darker than the three rows above
it across its whole width. Its mean brightness is 118.2 against 133.8, and it is 9.9
to 24.4 darker in every stretch of 64 columns. From row 77 down, the first column is
darker than the three columns beside it. Over those rows its mean brightness is 131.9
against 138.6, and it is 1.5 to 12.6 darker in stretches of 48 rows. At the edge of the
Classic view this goes unnoticed. In the wider room the row and the column lie inside
the sky, the fence and the ground, so they drew the old frame whatever artwork
surrounded them.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-wildwest.jxl)
carries replacements for those pixels and marks the ones that change with alpha. Each
replaced pixel of the last row takes the original pixel two rows up, and each replaced
pixel of the first column the original pixel two columns to its right. The
[room compositor](../../../../../web/petz/native-wide-room.js) draws marked pixels over
the original picture for this room and keeps every unmarked pixel of the original. The
first pixel of the picture stays unmarked. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses a Wild West picture
that differs from the original anywhere but in its last row and in its first column
from row 77 down. The night picture is drawn whole. Its middle is the earlier relit
picture's, apart from the last row and 434 pixels of the first column. Classic keeps
the original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that
marked pixels of the last row and of the first column replace the original, that an
unmarked pixel keeps it, that the rows below the original come from the artwork, that
the night picture is used whole, and that a file without marks changes nothing. The
packer was run on the installed pictures. It refused a daytime picture with one other
original pixel changed, one with the first pixel changed, one with the first column
changed one row above the allowed stretch and one with the last column changed. The
compositor was also run on the installed artwork and the original picture. In the
resulting daytime room 1,394 original pixels differ, 952 in the last row and 442 in the
first column from row 77 to row 766. The last row has a mean brightness of 134.0
against 133.8 in the three rows above it. In stretches of 64 columns it stays within
4.0 of them. From row 77 to row 766 the first column has 138.5 against 138.6 in the
three columns beside it. In stretches of 48 rows it stays within 2.5 of them. These are
component checks.

In a desktop browser, with the game loaded from the source server and the restored
rooms shown in widescreen, the daytime room had the same 1,394 replaced pixels and no
other changed pixel of the original picture outside the Case, the pump, the poster and
the saloon doors. The page on
[widescreen playrooms](../../extended-rooms.md#preparing-artwork) gives the comparison
of the whole room by day and at night.
