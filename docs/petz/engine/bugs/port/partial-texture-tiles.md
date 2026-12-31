# Taking patterned clothing from the closet could stop the game

A Petz 4 accessory could import successfully and then stop the game when
taken from the Clothes Closet. The failure occurred when the garment
first loaded its embedded pattern.

The [texture loader](../../../../../web/petz/native-texture-loading.js)
repeats the pattern across the texture. A 24-pixel pattern fits ten times
across a 256-pixel row, leaving 16 pixels. The indexed drawing code
copied all 24 pixels again. On the first row, stored at the high end of
the bottom-up image, the extra eight bytes fell outside the allocation.

When drawing into a texture, the
[indexed blitter](../../../../../web/petz/native-texture-drawing.js)
now stops each copy at the end of the destination row. It advances to
the next source row by the full pattern width so the partial tile stays
aligned.

The [loading test](../../../../../tests/petz/native-texture-loading.test.mjs)
checks every row of a 256 by 256 texture made from a 24 by 24 pattern,
including both partial edges. It also checks the texture offsets and
release of the pixel storage and cache reference.

The [garment import test](../../../../../tests/petz/browser-item-file.test.mjs)
also covers a bitmap whose original width divides evenly into 256. The
decoder trims four transparent columns from each side of a 32-pixel
bitmap, leaving a 24-pixel tile. The test loads the garment through
[InitClot](../../../../../web/petz/native-garment-sprite.js), checks every
pixel for both species and verifies that the loader releases its resources.
