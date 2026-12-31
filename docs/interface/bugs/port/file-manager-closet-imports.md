# File Manager rejected every toy and clothing download

[Documentation](../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

[File Manager](../../local-files.md)

The Toyz and Clothes folders listed installed items and allowed palette changes.
The upload handler stopped at the Windows module header, so even a supported
toy with a single paint change was refused.

The [reader](../../../../web/petz/browser-item-file.js) identifies the game and
template, then compares the visual resources with the stock definitions.
The [startup loader](../../../../web/petz/browser-local-files-runtime.js)
registers replacements and new catalog entries before the first directory scan.
Petz 4 uses FLH and FLM resources for shelf pictures. The [filmstrip reader](../../../../web/petz/browser-item-sprites.js)
checks the frame groups and converts edited pixels to the game's SPR format.
The original file remains available for download and Reframed backups.
An invalid item is left out of the catalog without blocking the other files.

The [import checks](../../../../tests/petz/browser-item-file.test.mjs) cover a
renamed Auto-Rolling Ball, distinct edits on two IDs, clothing slots and
repacked resources. The [catalog checks](../../../../tests/petz/native-custom-items.test.mjs)
exercise the built-in factories and legacy ID reservations.
