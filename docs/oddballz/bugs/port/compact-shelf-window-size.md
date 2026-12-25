# The compact Shelf window-size button did not respond

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The retail Shelf uses four frames for its window-size button. Its release handler at `1150:152c` sends event 7 and shell command 9 to enter full screen, or event 8 and command 10 to return to the window. The playpen’s browser command handler already served these commands for the full retail Shelf. A compact Shelf displaying the same button ignored a press there.

When the browser supports full screen and the Shelf provides the four-frame sequence, the compact playpen registers the button and draws its pressed or full-screen frame. If Escape leaves full screen while the button is down, the playpen releases the button and restores the windowed frame. [Shelf input](../../../../web/oddballz/shelf-contents.js) · [Authored pointer replay](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)

The bounded pointer replay passed using an authored Shelf and a simulated browser Fullscreen API. It verifies the frame changes, commands 9 and 10, events 7 and 8, and the release after Escape.
