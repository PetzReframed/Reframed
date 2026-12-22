# Hair edits disappeared on import

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The [house](../../storage.md) could choose a baby's saved variation but always drew the original hair for that variation. Changes in the two Linez caches disappeared even if the cached style had all the same strands.

The [save reader](../../../../web/babyz/save-layout.mjs) accepts matching caches with up to 64 integer attachment rows. The [live model](../../../../web/babyz/live-models.mjs) keeps the stock attachment count, group and parent. A visible ball in group zero can take its saved position, color, diameter, outline, fuzz and a recognized stock texture. The house leaves hidden attachments alone. The original uses them for more than drawing, including the [toy landing point](../../autonomous-play.md).

The [fixture tests](../../../../tests/babyz/house-appearance.test.mjs) cover invalid sizes, offsets, references and textures. A [generated baby](../../../../tests/babyz/test_installed_adoption.py) with a changed strand also matches the reference conversion from four angles. New strands, a different parent and custom bitmaps remain outside this path.
