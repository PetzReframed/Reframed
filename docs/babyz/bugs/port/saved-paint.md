# Imported babies lost their painted markings

A baby's adoption code selects the stock form. Its saved Linez can have different painted details even when that code and the variation seed stay the same. The house read the colors and sizes of the underlying balls but regenerated the paint.

The [save reader](../../../../web/babyz/save-layout.mjs) now takes the paint from two matching caches in a fully parsed body. The [house renderer](../../../../web/babyz/live-models.mjs) normalizes each direction as in `PaintBallInfo::Parse` (`0x4c32da`). A negative diameter marks a [chicken pox spot](../../illness.md#the-spots). Each spot keeps its position among the visible marks. Replacing just the positive rows could put a spot over the wrong detail.

The house accepts up to 64 unoutlined rows with nonzero sizes no larger than their parent, including all 17 spots. A missing ball, unrecognized texture or incomplete set of spots leaves the form's original paint and spots together. The stored file does not change.

[Generated saves](../../../../tests/babyz/house-appearance.test.mjs) cover saved textures, projection and fallback. The [stock comparison](../../../../tests/babyz/test_installed_adoption.py) draws the changed head from four angles and compares it with the same Linez converted directly.
