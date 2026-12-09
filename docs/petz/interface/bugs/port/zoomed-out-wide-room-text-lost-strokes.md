# Zoomed-out widescreen rooms lost strokes of their text

A widescreen room shown smaller than its own pixels broke the game's text. This
happened in a browser zoomed out below 100% and in a window under the Playpen's
minimum size. The tip line at the bottom of the room and the Case's labels lost
parts of their letters: at 90% zoom "To pet your Petz" read "To pel your Pelz",
and one of the Case's two "Pick a Pet" labels read "Pick a Pct".

The [stylesheet](../../../../../web/petz/style.css) showed the wide room's
canvas with nearest-neighbour scaling (`image-rendering: pixelated`). That keeps
sprite edges sharp when the room is enlarged on a screen with a fractional
display scale. A reduction done that way keeps some rows and columns of the
picture and drops the others, so at 90% every tenth row and column of the room
was missing. Text, whose strokes are one pixel wide, lost whole parts of
letters. Classic rooms have no such rule and are scaled smoothly.

The [wide room layout](../../../../../web/petz/browser-wide-room.js) now marks a
reduced room (`data-wide-room-reduced`). A room is reduced when its screen pixels
per room pixel, the device pixel ratio times the room's own scale, fall below
one. A reduced room is scaled smoothly, so every stroke stays in the picture.
An enlarged room, and one shown at exactly one screen pixel per room pixel, keep
nearest-neighbour scaling. The text of a reduced room is slightly soft, because
the room's pixels share fewer screen pixels. At 100% zoom the room is shown
pixel for pixel.

The [layout component check](../../../../../tests/petz/browser-wide-room.test.mjs)
covers the mark for zoomed-out, enlarged, exact and phone-sized presentations
and its removal when the room leaves the wide view. A manual check in headless
Edge at a device scale factor of 0.9 showed the restored Family Room's canvas
scaled smoothly, with every letter of the tip line and the Case's labels intact.
With nearest-neighbour scaling forced back on, the same frame showed the broken
letters.
