# A darker line in the sky marked the old right edge of the widescreen Snow Scene

The widescreen restored Snow Scene showed a short darker line in the open sky at the
right edge of the original room rectangle, in daylight and at night. This page gives the
cause, the fix and its checks.

The last column of the original 1024 by 768 picture holds a line from row 21 to row 50,
where the sky beside it has one flat colour. The sky is RGB 22, 26, 215. The line is 51,
67, 206 in row 21 and 22, 28, 169 in the 29 rows below it. At the edge of the Classic
view this goes unnoticed. In the wider room the line stands in open sky, 30 pixels long,
so it marked the old right edge whatever artwork surrounded it. The relit night picture
carried the line too. Its brightness there was 69 in row 21 and 34 to 36 below it,
against 42 to 43 in the sky, and the column beside the line was 2 to 3 darker than the
sky.

The [daytime widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-snowscene.jxl)
carries replacements for those 30 pixels and marks them with alpha. Each takes the sky's
colour. The [room compositor](../../../../../web/petz/native-wide-room.js) draws marked
pixels over the original picture for this room and keeps every unmarked pixel of the
original. The first pixel of the room rectangle stays unmarked. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses a Snow Scene picture
that differs from the original anywhere but in its last column from row 21 to row 50.
The [night picture](../../../../../resources/shared/widescreen/wide-p4-snowscenen.jxl) is
a complete painting. It gives the line and the darker sky beside it the night sky of
their rows. Classic keeps the original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that
marked pixels at both ends of the line replace the original, that an unmarked pixel
keeps it, that the sky right of the room rectangle comes from the artwork, that the
night picture is used whole, that the Petz 5 Snow Scene keeps its own picture and that a
file without marks changes nothing. The packer was run on the installed pictures. It
refused a daytime picture with one other original pixel changed, one with the first
pixel changed, and two with the last column changed one row above and one row below the
allowed stretch. The compositor was also run on the installed artwork and the original
picture. In the resulting daytime room 30 original pixels differ, all in the last column
from row 21 to row 50, and each has the sky's colour. In the night room 116 pixels of
the middle differ from the earlier night picture, in columns 1020 to 1023 from row 19 to
row 53. Their brightness is 42 to 43, within 1 of the sky around them. These are
component checks. The room has not been checked in browser gameplay.
