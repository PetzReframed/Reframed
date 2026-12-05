# A brighter last row and first lawn column outlined the old frame in the widescreen Back Yard

The widescreen restored Back Yard showed a thin lighter line in the lawn along the
lower edge of the original room rectangle, and a fainter one along the lower part of
its left edge. This page gives the cause, the fix and its checks.

The last row of the original 1024 by 768 picture is brighter than the lawn above it:
its mean brightness is 83 against 58. Below the soil plot the picture's first column
is brighter as well, 65 against 58. At the edge of the Classic view this goes
unnoticed. In the wider room the same pixels lie inside the lawn, so they drew the
old frame whatever artwork surrounded it.

The [daytime widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-backyard.jxl)
carries replacements for those pixels and marks them with alpha. The
[room compositor](../../../../../web/petz/native-wide-room.js) draws marked pixels
over the original picture for this room, as it does for
[the restored Toy Closet](widescreen-toy-closet-frame-outline.md), and keeps every
unmarked pixel of the original. An artwork file without marks leaves the whole
original picture in place. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) refuses a Back Yard
picture that differs from the original anywhere else: only row 767, and column 0
from row 660 down, may change. The replacements are lawn from the original picture,
like the rest of the [added ground](../../extended-rooms.md#artwork-and-lighting).
The night and overcast pictures are complete paintings and replace the same pixels.
Classic keeps the original picture.

The [compositor test](../../../../../tests/petz/browser-wide-room.test.mjs) checks
that marked pixels of the last row and of the first column replace the original,
that an unmarked pixel keeps it, that the night and overcast pictures are used
whole, and that a file without marks changes nothing. The compositor was also run
on the installed artwork and the original picture. In the resulting room 1,008
original pixels differ, all within that row and column, and the mean brightness of
the row (59) and of the column (58) matches the lawn beside them. These are
component checks. The room has not been checked in browser gameplay.
