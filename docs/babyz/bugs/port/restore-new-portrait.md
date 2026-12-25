# Restore refused a download with a new picture

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

After using **Download with new picture**, a player could import the file as another baby but could not restore the same baby's care. Restore expected the original pictures. It could also mistake a longer picture for new records in the body.

For a compatible house import, the [copy reader](../../../../web/babyz/save-copy.mjs) sets aside the first picture and puts the original one back in a temporary copy. [Restore](../../../../web/babyz/storage-page.mjs) checks the rest of the file as usual, including a dependent's picture. It then draws the first picture from the verified outfit, weight and spots with this baby's saved appearance. Every byte must match before the player can confirm. The house keeps the original pictures.

The [generated cases](../../../../tests/babyz/babyz-storage.test.mjs) cover a smaller picture with new spots and toy memories, a larger picture with a dependent, a room change and cancellation. They also change individual pictures and the saved weight independently to check that a mismatch prevents any write.
