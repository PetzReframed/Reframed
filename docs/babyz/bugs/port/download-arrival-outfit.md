# A downloaded baby could be missing the diaper worn on arrival

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

An imported baby with an empty lower clothing slot gets a White Diaper on arrival. This happens before the player changes clothes. Downloading the baby could use the earlier empty slot.

[Downloads](../../../../web/babyz/storage-page.mjs) now ask the [live model](../../../../web/babyz/live-models.mjs) what the baby wears. A compatible wardrobe can carry the diaper or an empty slot if the player has since taken the diaper off. Unopened copies keep their stored outfit. Unrecognized clothing slots stay intact.

The [File Manager check](../../../../tests/babyz/babyz-storage.test.mjs) downloads an imported playmate before play, after arrival and on the changing table. It also checks that downloading leaves the stored copy unchanged.
