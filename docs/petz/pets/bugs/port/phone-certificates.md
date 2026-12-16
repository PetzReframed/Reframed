# Phone certificates and the heart announcement could be cut off

The Adoption Pledge was enlarged inside a scrolling panel. A narrow screen could hide the end of
each line and part of the picture. The [phone layout](../../../../../web/shared/browser-mobile-layout.js)
fits all three certificates to the available width and height, leaving space for their buttons.
The original painting stays at its native resolution. On small screens its text appears smaller.

The heart starts at the pets' midpoint and grows from 25 by 21 to 396 by 332 pixels.
Near the edge of a room the names and dismissal button could end up outside the visible area.
[Sprite positioning](../../../../../web/petz/native-alpo-draw-point.js) now keeps the heart inside
the room as each frame changes. Resizing also moves the button's hit area after playback ends.

See the [mobile layout checks](../../../testing/mobile-layout.md) and
[heart positioning test](../../../../../tests/petz/native-hart-mating.test.mjs).
