# Cropped rooms kept boundaries outside the visible window

A smaller browser or desktop window cropped the wider room's presentation while the game retained
the full room's logical client. Pets and toys could remain in hidden side or bottom areas, and
client-edge behavior used edges the player could not see.

The [room layout](../../../../../web/petz/browser-wide-room.js) now reports its visible rectangle.
Classic and widescreen rooms crop the sides equally and remove excess floor from the bottom.
They retain native pixel size down to the Playpen's minimum client, then scale for smaller spaces.
The [stage service](../../../../../web/petz/browser-native-stage.js) applies the rectangle once at
the next simulation update, through the existing main-thread or worker stage notification.
The logical room bounds follow the crop, and the native offscreen-sprite correction brings pets
and loose toys inside it during the resize. Ordinary movement retains the native outside margin.

The full drawing surface, stride and room origin remain unchanged. Pointer conversion continues
to use the displayed client transform. The debug viewport outline uses the logical client rather
than the drawing canvas. Growing the window restores the full bounds, and pending changes wait
through widescreen room travel before correcting actor positions.

The cropped menu retains a stacking level above the client canvas. At phone sizes its
inverse scale creates a stacking context. Without that level, the canvas receives taps
intended for dropdown items even though those items remain visible. The hosted WebKit
check opens Help and selects Licence with ordinary touch input to cover this interaction.

Focused checks cover Classic and wide bounds, menu visibility, browser and desktop layout, resize
coalescing, sprite correction, pointer mapping, drawing stride, debug outlines and the packaged
frame assertion. The [widescreen gameplay check](../../../../../tests/petz/check_browser_widescreen_rooms.py)
compares native bounds with the visible client intersection. Component tests do not establish
browser gameplay or native installer acceptance.
