# Restore could skip a usable backup of a damaged gallery photo

A truncated JPEG XL photo can keep its filename and the ID that the browser saved when the camera took it. The [Picture Gallery](../../photos-and-baby-book.md) could flag the photo as damaged while Restore saw the matching ID and skipped the good copy in a backup. Restored pages and frames still pointed to the unreadable photo.

[Restore](../../../../web/babyz/backup.mjs) now keeps the damaged entry and looks for a usable copy under another number. If it finds none, it puts the backup photo under a free number. Only incoming pages and frames that match both the old filename and the ID follow that copy. A second Restore reuses it. If the gallery is full and has no usable copy, Restore stops before changing the household.

This check covers damage the [gallery catalogue](../../../../web/shared/browser-native-photo-storage.js) can detect while listing the photos. Back Up checks every file and can still stop on the damaged entry. After checking the recovered photo, the player can delete the damaged entry in the Picture Gallery.

The [gallery tests](../../../../tests/babyz/babyz-photos.test.mjs) shorten a saved JPEG XL file after Back Up. They check the recovered bytes, repeated Restore, a retained Baby Book and a full gallery.
