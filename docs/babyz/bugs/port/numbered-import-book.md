# An imported Baby Book could go to another baby

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Upload a baby and its Baby Book together when another baby already has the same name. The house offers a number for the new arrival. File Manager used the book's original name even after the player accepted that number. The resident could get the new baby's pages or a question about replacing their own.

The [house importer](../../../../web/babyz/house-import.mjs) tells [File Manager](../../../../web/babyz/local-files.mjs) the name inside the original save or Reframed adoption before asking about a new name. File Manager waits for the other files in this upload, including those in other folders. It compares the book's filename with the baby's original name, ignoring case. When only one pair matches, it asks before putting the book under a new name. The destination must still be the same baby and have no saved pages.

If the player cancels the baby or the import fails, File Manager skips the matching book. The [shared window](../../../../web/shared/browser-local-files-window.js) supplies the filenames before reading them so a matching filename can protect a resident even when the baby file cannot be opened. When several babies or books share a name, upload each pair separately. Cancelling only the book keeps the imported baby. A book uploaded on its own still uses its filename and asks before replacing pages.

The [File Manager checks](../../../../tests/babyz/babyz-local-files.test.mjs) use generated babies and pictures, change file order and folder, cancel each choice and simulate a failed read or a name change. The [house checks](../../../../tests/babyz/babyz-storage.test.mjs) follow the original name through both import formats.
