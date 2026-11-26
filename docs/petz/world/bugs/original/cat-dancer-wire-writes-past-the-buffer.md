# The cat dancer wire can write past the screen buffer

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original draws the Yellow Cat Dancer's wire with dots whose bounds test checks only their first byte, so a dot near the corner of the stage bits can write past their end. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Original `XDrawCurveHack` (`Petz 5.exe` `0x469270`) draws the Yellow Cat
Dancer's dotted wire as 2×2 dots, each written as six bytes across two rows. The
bounds test checks only each dot's first byte against `(height-1)*stride-1`.
Near the top-right corner of the stage bits, a dot can therefore write up to 4
bytes past the end of the bitmap.

[The Cat Dancer drawing](../../../../../web/petz/native-yellow-cat-dancer.js)
drops only the bytes beyond the end of the bits and draws every in-range pixel
as the original does. `tests/petz/test_native_yellow_cat_dancer.py`
(`test_draw_and_curve_hack`) pins the routine and its bounds test, and
`tests/petz/native-yellow-cat-dancer.test.mjs` covers dots at the buffer edge. This
establishes the function defect and its correction. A visible effect in the
original game was not observed. Save-file layouts are unchanged.
