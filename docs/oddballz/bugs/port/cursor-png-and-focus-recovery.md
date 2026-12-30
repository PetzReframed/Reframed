# Hardware mouse hand cursors could fall back to the system arrow

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

[`cursor.js`](../../../../web/oddballz/cursor.js) previously passed raw monochrome Windows `.cur` blobs directly into CSS `url(...)` rules applied only to `<canvas>`, and [`app.js`](../../../../web/oddballz/app.js) did not reset `classCursor` to cursor `0` (`1000`) after a mouse release outside the stage or when the window regained focus. Browsers that reject 1-bpp `.cur` blobs in CSS cursor rules or hover over stage overlays fell back to the system arrow cursor.

[`cursor.js`](../../../../web/oddballz/cursor.js) now decodes each 32 by 32 monochrome cursor resource into an 8-bit RGBA PNG blob with its original hotspot and applies the cursor style to both `<canvas>` and `#oddballz-stage`. [`app.js`](../../../../web/oddballz/app.js) restores the resting open hand when pointer buttons release off-stage or focus returns to the window. [`oddballz-cursor-sprite.test.mjs`](../../../../tests/oddballz/oddballz-cursor-sprite.test.mjs) checks PNG encoding across all 70 cursor resources and verifies stage cursor application.
