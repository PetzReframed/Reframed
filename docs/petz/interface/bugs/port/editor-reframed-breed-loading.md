# Reframed JSON and ZIP breeds and items failed to reopen in the AI Asset Editor

[AI Asset Editor](../../asset-editor.md)

Opening a modern Reframed breed or item package (`.breed.json`, `.cat.json`, `.dog.json`, `.pig.json`, `.bunny.json`, `.toy.json`, `.clo.json` or its `.zip` form) failed in two places. **Open File** only checked legacy file extensions and rejected `.json`, `.zip` and `.act` files before inspecting their bytes. Calling `import_appearance` (or reopening a `.cat`, `.dog`, `.toy` or `.clo` compiled back to PE32 via `compileReframedBreedToPe` or `compileReframedItemToPe`) also failed, because those compilers rebuild the `.rsrc` section with `replaceModuleResourceTree` while `reopenBreed` and `changedResources` only accepted the `.petzlnz` layout produced by `replaceBreedLnz` and `applyItemIdentity`.

[editor-workspace.js](../../../../../desktop/src/editor-workspace.js) now includes `.json`, `.zip` and `.act` in the **Open File** picker and identifies Reframed breeds, toys, garments, pets, palettes, voices and playscenes by their bytes. [editor-assets.js](../../../../../desktop/src/editor-assets.js) and [editor-transfer.js](../../../../../desktop/src/editor-transfer.js) verify compiled resource-tree modules against the installed parent template and normalize them back into the editor's canonical layout while still rejecting tampered headers or unsupported resource edits, falling back to read-only preview when **Open File** meets unsupported changes or a Petz 4 target.

The [desktop workspace tests](../../../../../desktop/tests/editor-workspace-snapshot.test.mjs) verify **Open File**, `import_appearance`, session round-trips, tamper rejection and read-only preview fallback across modern Reframed formats.
