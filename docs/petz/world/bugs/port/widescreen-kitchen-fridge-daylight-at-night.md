# The open fridge kept its daytime colours at night in the widescreen restored Kitchen

At night the open fridge of the widescreen restored Kitchen showed as a lighter
rectangle in the darker room. The fridge, its door and the wall, dishwasher and floor
around them kept their daytime colours. This page gives the cause, the fix and its
checks.

The picture of the open fridge includes the room around the fridge
([the door picture](widescreen-kitchen-fridge-door-cut.md)) and is drawn in the
colours of the original daytime picture. The
[night picture](../../../../../resources/shared/widescreen/wide-p4-kitchenn.jxl) of
the widescreen restored Kitchen relights the original room rectangle as well.
The Petz 5 Kitchen draws one door picture
in both lighting states, because its night picture hardly changes around the fridge.

The restored Kitchen's door has a
[night picture](../../../../../resources/shared/widescreen/wide-p4-kitchenn-fridge-door.jxl)
of its own. The generated door leaf matches the night palette while the cabinet
interior retains its existing night pixels and shelf positions. The door ends
beside the cabinet base and leaves transparent padding below it.
The [room geometry](../../../../../web/petz/wide-room-geometry.js) gives the night
room this picture and the daytime room the daytime one. Classic shows the daytime
room and keeps the original picture of the open fridge.

The night sprite's JPEG XL round trip preserves every RGBA value. Its complete
room composition and appliance boundaries were inspected after native drawing,
with both open and closed fridge states. Drawing the sprite changes no pixels
outside its configured rectangle. These are artwork and component checks. The
four cabinets under the counter draw their open pictures in the same way, and
their night colours have not been checked.

The [page test](../../../../../tests/petz/browser-wide-room.test.mjs) checks that the
night room loads the night door picture and the daytime room the daytime one, and the
[publication test](../../../../../tests/petz/native-world-frame-publication.test.mjs)
that both lighting states accept a door of the restored size. These component tests
pass. The open fridge at night has not been checked in browser gameplay.
