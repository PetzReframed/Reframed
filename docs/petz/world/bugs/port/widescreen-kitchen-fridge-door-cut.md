# The open fridge door ended at the old left edge in the widescreen restored Kitchen

In the widescreen restored Kitchen the open fridge's door ended in a straight vertical
line at the left edge of the original room rectangle, from the top of the room down
to just below the dishwasher's handle bar. This page gives the cause, the fix and its
checks.

An open cabinet draws one picture that holds its interior and its open door
([Kitchen cabinets](../../room-contents.md#kitchen-cabinet-stock-is-live-nested-content)).
The fridge's picture is 222 by 397 pixels at the top left corner of the original
picture and includes the room around the fridge. The open door leans like every
vertical edge of the room, so its free edge leaves the picture about 230 rows down,
and above that the picture's first column cuts the door off. In Classic that column
is the edge of the view. In the wider room the wall continues left of it, and the cut
showed.

The [restored Kitchen's door picture](../../../../../resources/shared/widescreen/wide-p4-kitchen-fridge-door.jxl)
holds the whole open fridge, 236 by 397 pixels. The door's free edge runs on along
the line through the room's vertical vanishing point, which fits its visible part
within 0.34 pixels, and at the top of the room it lies 14 columns left of the old
edge. The 1647 added pixels are taken from the door's own visible pixels at the same
distance from the edge and of the same tone, so the door's dither continues across
the old edge. The picture is transparent wherever the original picture of the open
fridge equals the room under it. The
[room geometry](../../../../../web/petz/wide-room-geometry.js) gives the restored
Kitchen this picture, and the
[Kitchen door module](../../../../../web/petz/native-wide-kitchen-door.js) draws it
in place of the original picture and widens the fridge's drawn area by its 14
columns, as it does by 25 columns for the Petz 5 Kitchen. The fridge's shelves, cells
and click area keep their original rectangles. Classic keeps the original picture.

Drawn over the daytime room as the game draws it, the door picture gives the
original open fridge pixel for pixel right of the old edge. It differs from it only
in the 1647 added pixels left of that edge, 1471 over the wall and 176 over the
dishwasher's upper part. The closed fridge is the room picture's own and unchanged.
These are artwork checks.

The [draw test](../../../../../tests/petz/native-kitchen-cabinet-door-draw.test.mjs)
draws an item behind the open door at every cell offset for both door sizes. The
[page test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that each
wide Kitchen loads its own door picture, the restored one per lighting state. The
[publication test](../../../../../tests/petz/native-world-frame-publication.test.mjs)
checks that the restored Kitchen accepts only a door of its own size, and the
[dirty-region test](../../../../../tests/petz/native-world-frame-actor-drawing.test.mjs)
that the restored fridge repaints only the 14 wing columns its door reaches. These
component tests pass. The
[browser check of the open fridge](../../../../../tests/petz/check_browser_wide_kitchen_fridge.py)
has not been run, so the room has not been checked in browser gameplay.
