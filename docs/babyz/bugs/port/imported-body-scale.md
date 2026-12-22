# An imported baby appeared at the stock size

A private room prepared from a save could show a smaller or larger baby than the same save imported in File Manager. The house kept the colors but used the adoption form's point spacing, diameters and drawing switches.

The [appearance reader](../../../../web/babyz/save-layout.mjs) reads `[Default Scales]` when both appearance records agree. The first row changes point spacing and the second changes ball diameters. The renderer multiplies a point coordinate by the first value and shifts right eight bits. It multiplies a diameter by the second and shifts right nine bits for the radius (`0x488535`, `0x488615`). The house accepts two whole numbers from 50 through 150 to bound the projected size of a frame. Both stock values are 100.

`[Draw Small Balls]` sets whether a positive diameter that rounds down to zero still draws at radius one. `[Draw Linez Before Ballz]` chooses where lines without an explicit drawing order go. Each switch accepts a single 0 or 1. A repeated or invalid setting keeps its stock value independently of the others.

[Live poses](../../../../web/babyz/live-models.mjs), hit areas and new portraits share these settings. A hat or other attached garment stores its factors relative to the baby's two scales. The house adjusts these factors before fitting it to the parent ball. The import leaves the original appearance bytes alone.

The [generated examples](../../../../tests/babyz/house-appearance.test.mjs) exercise different factors, a garment and invalid rows. The [stock comparison](../../../../tests/babyz/test_installed_adoption.py) draws the same edited appearance from a prepared model and from a generated save at four angles. It compares two readers in the port. The running original game remains unverified.
