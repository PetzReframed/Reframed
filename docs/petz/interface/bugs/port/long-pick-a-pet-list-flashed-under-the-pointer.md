# A long Pick A Pet list flashed and jumped under the pointer

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

With more pets than fit on the screen, the Pick A Pet list flashed and jumped while the pointer moved down it, and the last pets were hard to reach. This page gives the cause, the fix and the check that verifies it.

The selected row of Pick A Pet holds the pet's picture, so it is taller than the other rows (`406b00`). When the
pointer moves to another row, the row selected before gets short again. The original window never scrolls. The port
lets a list that is taller than the game's window scroll, which is a port addition.

In a scrolled list a row above the pointer that gets shorter moves every row below it up by the picture's height.
Another row then lay under the resting pointer and was selected, the row before it got shorter in turn, and the list
kept moving and repainting. Near the end of the list the browser also pulled the scroll position back as the list's
height changed.

`web/petz/browser-native-popup-look.js` now moves the list's scroll position by the same amount when a row chosen
with the pointer changes place, so that row stays under the pointer. A list that is not scrolled behaves as before,
because its scroll position cannot go below zero.

Covered by `tests/petz/browser-native-popup-look.test.mjs` (a scrolled list of rows with pictures: the scroll
position follows when the row above gets shorter, stays when a row below does, and stops at the top). Verification
limits: the test uses a stand-in for the page's elements. The list was not tried in a browser with as many pets.
