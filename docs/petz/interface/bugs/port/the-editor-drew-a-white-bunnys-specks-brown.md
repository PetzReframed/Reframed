# The editor drew a white bunny's specks brown

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

In Tools > Editor the white bunny's coat had brown specks, where the game draws them pale grey. This page gives the
failure, its cause, the fix and the checks.

**Cause.** The [editor's preview](../../pet-editor.md#the-preview) took a coat texture's pixel indices as they are in
the file. The game reads a texture through its own colour table (the bitmap decode `4376e0`, reached from the texture
load `4919a0` through `4361b0`): a pixel keeps its index only where the table's colour is the palette's, and pixel 0,
pixel 255 and a pixel of any other colour take the palette's nearest colour. Most coats are drawn in the palette's own
colours, so the two readings agree. Petz 5's `COTTONWHITE`, the white bunny's coat, has a table of its own: its specks
are pixel 64, a pale grey there, which the game reads as palette 11. Taken as it is, 64 falls in the palette's band of
60 to 69, a brown no part of a white bunny has.

**Fix.** The preview reads each texture's pixels through the texture's own table, as the game does
([`preview-model.js`](../../../../../web/petz/editor/preview-model.js) `previewTextureSources`, with the nearest-colour
lookup of [`native-texture-codec.js`](../../../../../web/petz/native-texture-codec.js)
`createNativeBitmapPaletteTables`).

**Checks.** [`tests/petz/pet-editor-preview-model.test.mjs`](../../../../../tests/petz/pet-editor-preview-model.test.mjs)
reads a texture written in the test with a table of its own into the indices the game's own decode gives for the same
bytes; [`tests/petz/pet-picture-original.test.mjs`](../../../../../tests/petz/pet-picture-original.test.mjs) draws the
male bunny built by role, a white bunny, with no colour of the palette's 60 to 69. Both passed on a development machine
with the asset tree; no browser check has opened the editor on a bunny.
