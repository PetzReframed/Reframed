# Returned Petz was missing from File Manager

[File Manager](../../local-files.md) | [Interface bugs](../../README.md#bugs)

Return moves a pet from Adopted Petz to Returned Petz. The
[backup writer](../../../../web/petz/browser-player-backup.js) includes both
directories, but [File Manager](../../../../web/petz/browser-local-files-pets.js)
only looked in Adopted Petz. Its Delete action required a live roster entry.

File Manager now lists returned copies by filename in a separate folder.
**Move to Petz** uses the [existing restoration path](../../../../web/petz/browser-cheat-neglect.js)
to move the save, update the Case and reset neglect. File Manager checks
disabled saves too, since those pets are absent from the roster.

After confirmation **Delete** removes only the selected file through
[pet persistence](../../../../web/petz/browser-native-pet-persistence.js).
It never looks up an active pet by name or identifier for this action.
The [storage test](../../../../tests/petz/browser-local-pet-files.test.mjs)
exports a backup before and after deleting one of two identical files.
