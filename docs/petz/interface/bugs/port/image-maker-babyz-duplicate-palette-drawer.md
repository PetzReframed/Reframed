# Babyz characters showed a separate Palette drawer above Hex options in Image Maker

Selecting a Babyz character in [Image Maker](../../petz-image.md) displayed a standalone **Palette** drawer directly above **Hex options**, while **Hex options** also showed its own **Palette…** `256-color BMP` button. Petz and Oddballz characters did not show that extra drawer.

[Babyz character sessions](../../../../../web/petz/image/babyz-actors.js) set `supportsItemPalette: true`, which enabled the Toyz **Item palette** drawer renamed to **Palette** alongside **Hex options**.

Character sessions in `babyz-actors.js` now keep `supportsItemPalette: false` so **Item palette** appears only on Toyz, matching Petz and Oddballz. [Image Maker](../../../../../web/petz/image/app.js) places the session **Palette** selector directly beneath **Palette…** inside **Hex options** (`#hex-palette-select-row`), keeping uploaded `.bmp` palettes, palettes from Local Files, **Body paint** coat palettes and **Reset hex options** synchronized.

Verified in [Babyz adapter checks](../../../../../tests/petz/petz-image-babyz.test.mjs), [page checks](../../../../../tests/petz/petz-image-page.test.mjs) and [browser checks](../../../../../tests/petz/check_browser_petz_image.py).
