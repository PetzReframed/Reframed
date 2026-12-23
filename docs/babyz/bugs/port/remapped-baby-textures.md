# Imported textures could lose their colors or hide paint

A saved texture can take its colors from the ball it covers. The house only recognized rows in mode zero. A remapped row could hide an attached curl or interrupt the paint list even when the house already had the bitmap.

[The save reader](../../../../web/babyz/save-layout.mjs) keeps the mode with each supported texture slot. [House drawing](../../../../web/babyz/live-models.mjs) shares the converted tile and derives a color table from the fill, as in the [original texture rules](../../nursery.md#textures). Mode one uses the shade table. Higher modes shift only the first ten indices. Both preserve transparent pixels. The house still uses known tiles at the default size and never opens a saved path.

[Appearance tests](../../../../tests/babyz/house-appearance.test.mjs) cover the body, attachments, paint, transparency and a missing bitmap. [Storage tests](../../../../tests/babyz/babyz-storage.test.mjs) check that an older portrait can still be restored when every pixel matches the earlier drawing.
