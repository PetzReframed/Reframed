# Cropped rooms shook as page scrollbars changed

A room fitted to a short browser window could shift sideways repeatedly while
horizontal and vertical page scrollbars appeared and disappeared.

The [cropped layout](../../../../../web/petz/browser-wide-room.js) used the whole
available height and then added an eight-pixel bottom margin. That overflow
changed the visual viewport measured for the next layout. The crop now has no
bottom margin, so fitting the game does not create additional page overflow.

The [hosted room check](../../../../../tests/petz/check_browser_live_room_set.py)
samples consecutive animation frames after resizing Classic and widescreen
rooms. It checks document overflow and a stable displayed rectangle. The
[layout component check](../../../../../tests/petz/browser-wide-room.test.mjs)
covers the margin requirement without running gameplay.
