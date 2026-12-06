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
holds the whole open fridge, 236 by 397 pixels. The generated door leaf fits within
the 14-column extension and ends beside the cabinet base. Transparent padding below
the shortened leaf keeps the sprite canvas and its placement unchanged. The cabinet
interior retains its existing pixels and shelf positions. The
[room geometry](../../../../../web/petz/wide-room-geometry.js) gives the restored
Kitchen this picture, and the
[Kitchen door module](../../../../../web/petz/native-wide-kitchen-door.js) draws it
in place of the original picture and widens the fridge's drawn area by its 14
columns, as it does by 25 columns for the Petz 5 Kitchen. The fridge's shelves, cells
and click area keep their original rectangles. Classic keeps the original picture.

The encoded daytime and night sprites were drawn through the native compositor
and inspected with their complete room and native-resolution appliance crops.
Drawing either sprite changes no pixels outside its configured rectangle. The
closed fridge remains part of the background. These are artwork and component
checks, not browser gameplay acceptance.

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
