# Touch players could miss a photo while holding a baby or toy

A player could press Space while holding a baby or toy. On a touchscreen the bar required a free hand and ignored a second finger, so the player had to let go to take a photo.

The [house bar](../../../../web/babyz/house-travel.mjs) accepts a second finger on the visible camera button while the first holds a baby or toy. This touch shortcut is a port addition. It uses the [camera's usual photo request](../../photos-and-baby-book.md#the-camera-button) on press. Lifting or cancelling the camera finger resets just the button. A later click cannot take another picture.

The [house controls tests](../../../../tests/babyz/house-travel.test.mjs) cover a moved button in a scaled room, both kinds of hold, overlapping fingers, cancellation, a late click and a tap on the navigation button. The [camera tests](../../../../tests/babyz/babyz-camera.test.mjs) cover the photo request, Space and Auto Save.
