# Imported babies lost their custom mouth

A baby with edited mouth shapes or colours reverted to the stock mouth
in the house and in new portraits. The [save reader](../../../../web/babyz/save-layout.mjs)
skipped the `[Polygons]` list that the [prepared pose](../../poses-and-saves.md#pickup-and-landing)
already used.

The stock mouth has five solid faces. Each row names four corners, a
fill, two edge colours, fuzz and a texture. An edge of −1 inherits the
fill (`0x4bddb1–0x4bddec`). The [save writer](../../../../web/babyz/adoption-cache.mjs)
spells out both colours and adds a tenth field for the outline.

The house accepts either format when the two appearance caches agree.
It limits the list to 64 faces to bound the work on every frame. The
[live model](../../../../web/babyz/live-models.mjs) keeps the whole stock
mouth if a corner falls outside the base skeleton or a row needs a
separate edge colour, fuzz, a texture or an outline. Other saved details
still apply.

[Generated saves](../../../../tests/babyz/house-appearance.test.mjs) check
the fill at the centre of a face, a hidden corner and malformed lists.
[Restore checks](../../../../tests/babyz/babyz-storage.test.mjs) cover
earlier portraits with stock mouths on both sides of the
[missing bitmap fix](missing-bitmap-fill.md). Restore compares every
pixel and keeps the original picture.
