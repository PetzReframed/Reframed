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
picture that changes pixels outside those border ranges and the narrow
[stone and palm join repairs](widescreen-south-seas-clipped-rocks-and-palms.md).
Those additional ranges occupy at most two native columns at either side.
The night and overcast pictures are complete paintings, and their own first column
and last row are replaced in the same way. Classic keeps the original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that
marked pixels of the first column and of the last row replace the original, that an
unmarked pixel keeps it, that the rows below the room rectangle come from the artwork,
that the night and overcast pictures are used whole, and that a file without marks
changes nothing. It also covers the separate stone and foliage repairs and adjacent
unmarked pixels. The border repair was checked with the packer and compositor against
the original picture. The packer rejected changes to an unrelated native pixel,
the first pixel, and the first column one row above its permitted stretch. Border
measurements established that the darker column and row were removed without a
replacement brightness step. Those measurements describe the border repair rather
than the total changed pixels in later artwork. Verification of the additional joins
is recorded separately. These are component checks, not browser gameplay acceptance.
