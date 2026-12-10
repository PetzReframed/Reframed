# Rooms on a phone lost their zoom and their sides

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

On a phone every room outside the Playpen was cut off at both sides and could no longer be magnified or moved with two fingers, so things near a room's edge, such as the arrows of the Toy Closet and Clothes Closet, could not be reached. This page gives the cause, the fix and the checks that verify it.

A window smaller than a room shows the room cropped: the sides are cut equally and the floor from the bottom, at
native pixel size down to the Playpen's smallest window, and the room's bounds follow the crop
([cropped rooms kept hidden boundaries](cropped-rooms-kept-hidden-boundaries.md)). That suits a desktop window,
where the player can make the window larger.

The crop was also applied on a phone. `web/shared/browser-mobile-layout.js` asked the room layout first in every
room outside the Playpen, and the room layout always answered on a phone. The phone's own layout
([touch and phone](../../touch-and-phone.md#phone-mode)) was therefore never reached: the whole room as the starting
view, two fingers and the Zoom button to magnify and move it, and a view that follows a held toy to the edge. A
phone cannot be made wider, so the cut sides stayed out of reach.

`web/petz/browser-wide-room.js` now leaves a room that is not widened to the phone's layout, and reports no crop for
it, so the room keeps its full bounds. A widened room on a phone is shown whole, scaled to the screen, as before the
crop was introduced. It is small on an upright phone, and the phone's magnified view does not apply to it.

Covered by `tests/petz/browser-wide-room.test.mjs` (the whole-room placement on a phone, and a room that is not
widened handed back to the phone's layout with no crop reported). Verification limits: the tests use stand-ins for
the page's elements. No phone or phone-sized browser was tried, and the hosted touch checks have not run on this
change. The windows that are too large on a phone, such as the Picture Gallery, were not examined separately.
