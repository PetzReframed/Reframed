# Silver Hoop is described as yellow

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Silver Hoop writes the same colour adjective as the Gold Hoop, yellow, although its art is grey. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Gold and Silver Hoop property initializers are byte-identical.
Both write color adjective 6 as 4 at `100012bb..100012c1`, despite Silver's
gray `HOOP_S1` artwork. The Gray Dog Food Bowl independently writes gray as
10 at `1000112f..10001135`; White Water Bowl writes white as 0. These original
instructions, module hashes and sprite hashes are pinned in
`tests/petz/test_native_toy_color_corrections.py`. The hoop and comparator artwork
was decoded with the executable's original `BMP/PALETTE` and visually inspected.

[`native-adoption-ball-initialization.js`](../../../../../web/petz/native-adoption-ball-initialization.js)
uses gray 10 for newly constructed Silver Hoops. Gold stays yellow 4. All other
properties and both native random draws retain their values and order.
Restoration preserves all 37 stored descriptors, including legacy yellow and
custom values; it consumes no random draws. Original assets and compatible
pet/breed formats are unchanged.

The hoop regression fails before the correction with actual color 4 versus
expected 10. Fourteen hoop, initialization and color-regression tests pass,
along with four original-source tests. This checks initialization and restoration
contracts, not an autonomous color-preference learning outcome.
