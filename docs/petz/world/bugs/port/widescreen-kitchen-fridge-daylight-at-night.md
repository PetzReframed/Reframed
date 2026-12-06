# The open fridge kept its daytime colours at night in the widescreen restored Kitchen

At night the open fridge of the widescreen restored Kitchen showed as a lighter
rectangle in the darker room. The fridge, its door and the wall, dishwasher and floor
around them kept their daytime colours. This page gives the cause, the fix and its
checks.

The picture of the open fridge includes the room around the fridge
([the door picture](widescreen-kitchen-fridge-door-cut.md)) and is drawn in the
colours of the original daytime picture. The
[night picture](../../../../../resources/shared/widescreen/wide-p4-kitchenn.jxl) of
the widescreen restored Kitchen relights the original room rectangle as well. Around
the fridge its light depends only on the height. Its green, for example, rises from
0.79 of the daytime level at the top of the room to about 0.92 at the fridge's foot.
On the wall above the fridge the daytime picture was about 40 levels lighter in green
than the night picture at the same place. The Petz 5 Kitchen draws one door picture
in both lighting states, because its night picture hardly changes around the fridge.

The restored Kitchen's door has a
[night picture](../../../../../resources/shared/widescreen/wide-p4-kitchenn-fridge-door.jxl)
of its own: the daytime door picture in the night light of each row, with the same
transparency. The night light per row is measured from the original picture and the
night picture under the fridge, and it reproduces that night picture within 3 levels.
The [room geometry](../../../../../web/petz/wide-room-geometry.js) gives the night
room this picture and the daytime room the daytime one. Classic shows the daytime
room and keeps the original picture of the open fridge.

Drawn over the night room as the game draws it, the open fridge differs from the
daytime one in the night light of each row by at most 1 level within the original
picture's columns. Across the picture's right and bottom edges, the mean colour of a
strip six pixels wide inside differs from the strip outside by at most 3 levels on
the floor, one level more than in the room's own pixels, and on the wall by as much
as the room's own gingham does. With the daytime picture these steps were 11 and 9
levels on the floor and 36 on the wall. These are artwork checks. The four cabinets
under the counter draw their open pictures in the same way, and their night colours
have not been checked.

The [page test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that the
night room loads the night door picture and the daytime room the daytime one, and the
[publication test](../../../../../tests/petz/native-world-frame-publication.test.mjs)
that both lighting states accept a door of the restored size. These component tests
pass. The open fridge at night has not been checked in browser gameplay.
