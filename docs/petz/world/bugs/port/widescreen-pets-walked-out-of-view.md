# Pets walked out of view in cropped widescreen rooms

[Documentation](../../../../README.md) | [World](../../README.md) | [Widescreen playrooms](../../extended-rooms.md#activity-regions)

In the restored outdoor rooms in widescreen, pets often walked out of view and stayed
out of sight for long stretches. It happened whenever the window was smaller than the
1920 × 1080 playfield, which covers nearly every browser window. A maximized window on
a 1920 × 1080 screen, for example, does not show the lowest rows of the added floor.

The [region extension](../../../../../web/petz/native-wide-room-regions.js) added floor
and sky rectangles that reached the edges of the whole playfield: native x −448 and
1472, and row 1080. A smaller window shows less of the side extensions and the added
floor, and the room's client follows that crop (see
[Cropped rooms kept boundaries outside the visible window](../../../interface/bugs/port/cropped-rooms-kept-hidden-boundaries.md)).
The regions kept the hidden parts. Pets choose spots from them for digging and burying
(region `0`), running around (`4`), watching the sky (`6`), rolling (`8`) and the
Circus hoop (`10`). Running around goes back and forth between the two ends of a
rectangle, at its top or bottom row, and rolling walks to a random point in one. So a
pet often went to ground the window did not show.

The extension now keeps only the visible part of each added rectangle, read from the
room's client (Shell `+2ac`), and leaves out an added rectangle that is wholly hidden.
When the window changes size, the [stage service](../../../../../web/petz/browser-native-stage.js)
fits them again at the next update, before its pull-back of pets and toys. The
authored rectangles stay exact.

[native-wide-room-regions.test.mjs](../../../../../tests/petz/native-wide-room-regions.test.mjs)
checks a widescreen Beach in a 1500 × 800 window. Every added rectangle of regions `0`,
`4`, `6` and `8` stays inside the visible part, and a roll that walked to native
x −448 stops at the visible edge, −238. A window that shows the whole playfield gets
the whole added terrain back in the same storage, a window narrower than the original
room keeps only the authored rectangles, and Classic restores the original buffers.
[browser-native-stage.test.mjs](../../../../../tests/petz/browser-native-stage.test.mjs)
checks that a crop fits the regions at the update that applies it. These are component
tests. How long pets stay in view during real play was not measured in the browser.
