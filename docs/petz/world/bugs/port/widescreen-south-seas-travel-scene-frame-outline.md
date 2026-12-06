# The original's last row and outer columns outlined the old frame in the widescreen South Seas Island travel scene

The widescreen restored South Seas Island travel scene showed thin lines along the old
frame of the original picture. One ran darker along its bottom edge, one darker down
the lower part of its left edge, and one down its right edge where the sea's wave
streaks did not run through. This page gives the cause, the fix and its checks.

The last row of the original 1024 by 768 picture is darker than the three rows above
it along its whole width. Its mean brightness is 41.3 against 54.9, and it is 5.2 to
22.0 darker in every stretch of 64 columns. From row 450 down, the first column is
darker than the three columns beside it, 54.3 against 64.9 and by 6.2 to 15.7 in
stretches of 48 rows. From row 300 to row 549 the pixels of the last column do not
continue the wave streaks of the column inside it. They differ from that column's
pixels by 19.6 levels on average, where neighbouring columns of the original's sea
differ by 10.0. From row 500 to row 549 the last column is also darker, 50.2 against
56.9. At the edge of the Classic view none of this shows. In the wider scene the row
and the columns lie inside the sea, so they drew the old frame whatever artwork
surrounded them.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-southseastrn.jxl)
carries replacements for those pixels and marks the ones that change with alpha. Each
replacement continues the sea beside it and has a colour of the original picture. The
[room compositor](../../../../../web/petz/native-wide-room.js) draws marked pixels over
the original picture for this scene and keeps every unmarked pixel of the original. The
first pixel of the picture stays unmarked. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses a South Seas Island
travel scene picture that differs from the original anywhere but in its last row, in
its first column from row 450 down and in its last column from row 300 to row 549. The
scene has one picture, shown in daylight. Classic keeps the original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that
marked pixels of the last row and of both outer columns replace the original, that an
unmarked pixel keeps it, that the rows below the original come from the artwork, and
that a file without marks changes nothing. The packer was run on the installed picture.
It refused a picture with one other original pixel changed, one with the first pixel
changed, one with the first column changed one row above the allowed stretch, and two
with the last column changed one row above and one row below its stretch. The
compositor was also run on the installed artwork and the original picture. In the
resulting scene 1,220 original pixels differ, 804 in the last row, 212 in the first
column from row 450 to row 765 and 204 in the last column from row 300 to row 549. The
last row has a mean brightness of 54.9, like the three rows above it. From row 450 to
row 766 the first column has 65.4 against 64.9 in the three columns beside it. From row
300 to row 549 the last column's pixels differ from those of the column inside it by
6.8 levels on average, and from those of the artwork's column beside the old edge by
5.9. These are component checks.

In a desktop browser, with the game loaded from the source server and the restored
rooms shown in widescreen, the scene shown on the way to the South Seas had the same
1,220 replaced pixels and no other changed pixel of the original picture.
