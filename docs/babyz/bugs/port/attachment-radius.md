# A curl could disappear or stop a baby moving

An imported hairstyle can attach a curl to the head and use another ball for its size. The house skipped those curls, sometimes dropping the rest of a style with them. A room prepared with that baby could fall back to still poses.

The final field of an `[Add Ball]` row can name a base ball. Its size field then gives a signed offset to the reference radius. The [live renderer](../../../../web/babyz/ball-model-drawing.mjs) reads the base ball's current radius even when that ball is hidden, scales the offset and clips the result to 0 through 64. Drawn pixels and grab areas use that same result. The [house](../../../../web/babyz/live-models.mjs) accepts offsets from −100 to 100 on group 0. The [converter](../../../../tools/babyz/baby_model.py) keeps the reference in each live form.

The [generated save tests](../../../../tests/babyz/test_saved_appearance.py) compare a tuft with a negative offset against the [prepared pose](../../poses-and-saves.md#pickup-and-landing). The [house tests](../../../../tests/babyz/house-appearance.test.mjs) check hidden references, changing sizes, later attachments and invalid indices. [Restore](../../../../tests/babyz/babyz-storage.test.mjs) also checks portraits made before these curls were visible.
