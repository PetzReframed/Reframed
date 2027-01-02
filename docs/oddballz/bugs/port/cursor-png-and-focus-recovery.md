# Hardware mouse hand cursors could fall back to the system arrow

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

[`app.js`](../../../../web/oddballz/app.js) previously passed raw monochrome Windows `.cur` blobs directly into CSS `url(...)` rules applied only to `<canvas>` and displayed `classCursor` alone even when `1038:0fbf` in [`cursor.js`](../../../../web/oddballz/cursor.js) skipped updating `classCursor` after an off-stage release or during a window blur. Browsers that reject 1-bpp `.cur` blobs in CSS cursor rules or hover over stage overlays fell back to the system arrow cursor, and an off-stage release could leave the last transition frame displayed.

[`app.js`](../../../../web/oddballz/app.js) now decodes each 32 by 32 monochrome cursor resource into an 8-bit RGBA PNG blob with its original hotspot, applies the cursor style to both `<canvas>` and `#oddballz-stage`, and displays `hand.shown` whenever the window is active and an idle `XCursor` rests at its aimed base hand while keeping [`cursor.js`](../../../../web/oddballz/cursor.js) bit-exact with `1038:08f1` through `1038:0fbf`. [`oddballz-cursor-sprite.test.mjs`](../../../../tests/oddballz/oddballz-cursor-sprite.test.mjs) checks PNG encoding and displayed cursor recovery on authored in-memory fixtures without requiring asset files.
