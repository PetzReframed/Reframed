# A darker first column and last row outlined the old frame in the widescreen South Seas Island

The widescreen restored South Seas Island showed a thin darker line down the left edge
of the original room rectangle, through the far sea, the sand and the water, and another
one along its bottom edge. Both showed in daylight, at night and in overcast weather.
This page gives the cause, the fix and its checks.

From row 64 down, the first column of the original 1024 by 768 picture is darker than
the three columns beside it: by about 3 in the haze over the horizon, 8 in the far sea,
16 to 18 on the sand and 8 in the water. From row 64 to row 766 its mean brightness is
132.8 against 146.7. The last row is darker than the three rows above it, 155.3 against
163.9 over its whole width and by up to 16 in places. At the edge of the Classic view
this goes unnoticed. In the wider room the column and the row lie inside the sea, the
sand and the water, so they drew the old frame whatever artwork surrounded them. The
relit night and overcast pictures carried the same darker column and row.

The [daytime widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-southseas.jxl)
carries replacements for those pixels and marks the ones that change with alpha. Each
replacement has the brightness of the pixels beside it and a colour of the original
picture. The [room compositor](../../../../../web/petz/native-wide-room.js) draws marked
pixels over the original picture for this room and keeps every unmarked pixel of the
original. The first pixel of the room rectangle stays unmarked. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses a South Seas Island
picture that differs from the original anywhere but in its last row and in its first
column from row 64 down. The night and overcast pictures are complete paintings, and
their own first column and last row are replaced in the same way. Classic keeps the
original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that
marked pixels of the first column and of the last row replace the original, that an
unmarked pixel keeps it, that the rows below the room rectangle come from the artwork,
that the night and overcast pictures are used whole, and that a file without marks
changes nothing. The packer was run on the installed pictures. It refused a daytime
picture with one other original pixel changed, one with the first pixel changed and one
with the first column changed one row above the allowed stretch. The compositor was also
run on the installed artwork and the original picture. In the resulting daytime room
1,246 original pixels differ, 713 in the last row and 533 in the first column above it,
from row 68 down. From row 64 to row 766 the first column has a mean brightness of
146.6 against 146.7 in the three columns beside it, and the last row has 163.9 like the
three rows above it. Taken separately for the haze, the far sea, the sand and the water,
the column stays within 1.6 of the columns beside it. At night the column has 96.8
against 96.6 and the row 153.4 against 153.7. In overcast weather they have 145.0
against 145.1 and 163.3 against 163.3. These are component checks. The room has not been
checked in browser gameplay.
