# A replacement could be deleted instead of the archived file

File Manager copied an upload to the Recycle Bin before removing it by name.
Another write during that interval could replace the file, leaving the new
version deleted and only the older one available to restore.

[File Manager](../../../../../web/petz/browser-local-files-panel.js) keeps
the content ID with the copy. The [browser store](../../../../../web/shared/browser-local-files-store-core.js)
compares it in the delete transaction. The [desktop store](../../../../../web/shared/desktop-local-files.js)
checks it before making a conditional delete request. If a storage failure
leaves the original unavailable, the backup remains in the bin.

A verified checksum or size error can prevent copying a damaged upload.
File Manager asks separately before permanent deletion and checks the file
again on confirmation. A temporary read failure never grants permission
to delete without a backup.
