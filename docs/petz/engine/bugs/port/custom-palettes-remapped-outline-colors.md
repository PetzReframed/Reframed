# Custom palettes remapped outline colors through the stock color map

When a pet, toy or garment drew with a custom 256-color palette, outline and
pupil pixels using index 244 could appear pink or otherwise tinted even when
entry 244 in the custom palette was black.

At startup, [`createNativeBitmapPaletteTables`](../../../../../web/petz/native-texture-codec.js)
builds `XDrawPort::sColorIndexTranslateTable` (`663388`) from the stock game
palette. Because entries 244 and 247 are both black (`RGB(0, 0, 0)`) in the
stock palette, the table maps index 244 to 247. Swapping `global662cd8` to a
custom palette left `global663388` pointing to the stock translation table, so
circles, lines and paintballs looked up entry 247 of the custom palette instead
of entry 244. Many community Petz 4 palette templates fill Windows-reserved slot
247 with a bright placeholder color.

[`createNativePetPalettes`](../../../../../web/petz/native-pet-palettes.js) and
[`selectNativePartPalette`](../../../../../web/petz/native-palette-spans.js) now
switch `global663388` to a 256-byte identity map whenever a non-game palette is
active and restore the stock translation map whenever drawing returns to the
game palette.

[`native-pet-palettes.test.mjs`](../../../../../tests/petz/native-pet-palettes.test.mjs)
verifies that custom palette draws map index 244 to entry 244, restore the stock
color map afterward, and switch the map across part-level palette changes.
