# A darker last row and first column outlined the old frame in the widescreen Gypsy Circus travel scene

The widescreen Gypsy Circus travel scene showed a thin darker line along the bottom edge
of the original room rectangle and a fainter one down its left edge, in the sky and
behind the fence. This page gives the cause, the fix and its checks.

The last row of the original 1024 by 768 picture is darker than the row above it across
its whole width, with a mean brightness of 54 against 67. The first column is darker than
the column beside it from row 190 to row 640, 46 against 49. Above and below that stretch
the two columns differ by about one level. At the edge of the Classic view this goes
unnoticed. In the wider scene the row and the column lie inside the picture, so they
drew the old frame whatever artwork surrounded them.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-circustrn.jxl)
carries replacements for those pixels and marks them with alpha. Where the last row
crosses the canvas of the tents and the booth it is part of the canvas laid below the old
edge ([the band below the old frame](widescreen-circus-travel-scene-bottom-band.md)).
Elsewhere each of its pixels takes the colour of the pixel above it. In the sky the first
column's pixels are chosen anew from the four colours of the sky's dither, aiming at the
colour of the sky beside them, so the column has the sky's brightness and grain. A copy
of the neighbouring column would show there as a line of paired pixels. On the fence and
the trees each pixel takes the colour of the pixel beside it. The
[room compositor](../../../../../web/petz/native-wide-room.js) draws marked pixels over
the original picture for this scene, as it does for
[the restored Gypsy Circus](widescreen-circus-frame-outline.md), and keeps every unmarked
pixel of the original. The first pixel of the room rectangle stays unmarked. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses a travel scene picture
that differs from the original anywhere but in its last row and in column 0 from row 190
to row 640. Classic keeps the original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that
marked pixels of the last row and of the first column replace the original, that an
unmarked pixel keeps it, that the rows below the room rectangle come from the artwork,
and that a file without marks changes nothing. The packer was run on the installed
picture. It refused a copy with one other original pixel changed, a copy with the first
pixel changed and a copy with the first column changed one row above the allowed stretch.
The compositor was also run on the installed artwork and the original picture. In the
resulting scene 1,206 original pixels differ, 857 in the last row and 349 in the first
column from row 190 to row 640. The last row has a mean brightness of 67.4, as the rows
below it, against 66.5 in the row above it. The first column has 49.4 from row 190 to row
640, between the 49.9 and 49.2 of the columns beside it. In the sky a pixel of it equals
its left neighbour in one row in ten, where the columns around it have between one in ten
and one in five. These are component checks. The scene has not been checked in browser
gameplay.
