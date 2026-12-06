# A darker last row and first column outlined the old frame in the widescreen Wild West travel scene

The widescreen restored Wild West travel scene showed a thin darker line along the
original picture's bottom edge and a fainter one down its left edge. This page gives
the cause, the fix and its checks.

The last row of the original 1024 by 768 picture is darker than the three rows above
it across its whole width. Its mean brightness is 70.4 against 86.8, and it is 3.1 to
23.6 darker in every stretch of 64 columns. From row 55 to row 762, the first column is
darker than the three columns beside it in stretches, by up to 12.1 in a stretch of 48
rows. Over those rows its mean brightness is 95.8 against 99.9. At the edge of the
Classic view this goes unnoticed. In the wider scene the row and the column lie inside
the plain, the slab, the ledge and the cliff, so they drew the old frame whatever
artwork surrounded them.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-wildwesttrn.jxl)
carries replacements for those pixels and marks the ones that change with alpha. Each
replaced pixel of the last row takes the original pixel two rows up, and each replaced
pixel of the first column the original pixel two columns to its right. The
[room compositor](../../../../../web/petz/native-wide-room.js) draws marked pixels over
the original picture for this scene and keeps every unmarked pixel of the original. The
first pixel of the picture stays unmarked. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses a Wild West travel
scene picture that differs from the original anywhere but in its last row and in its
first column from row 55 to row 762. The scene has one picture, shown in daylight.
Classic keeps the original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that
marked pixels of the last row and of the first column replace the original, that an
unmarked pixel keeps it, that the rows below the original come from the artwork, and
that a file without marks changes nothing. The packer was run on the installed picture.
It refused a picture with one other original pixel changed, one with the first pixel
changed, two with the first column changed one row above and one row below the allowed
stretch, and one with the last column changed. The compositor was also run on the
installed artwork and the original picture. In the resulting scene 1,236 original
pixels differ, 931 in the last row and 305 in the first column from row 55 to row 762.
The last row has a mean brightness of 86.9 against 86.8 in the three rows above it. In
stretches of 64 columns it stays within 1.2 of them. From row 55 to row 762 the first
column has 99.8 against 99.9 in the three columns beside it. In stretches of 48 rows it
lies between 3.6 darker and 6.5 brighter than them. These are component checks.

In a desktop browser, with the game loaded from the source server and the restored
rooms shown in widescreen, the scene shown on the way to the Wild West had the same
1,236 replaced pixels and no other changed pixel of the original picture.
