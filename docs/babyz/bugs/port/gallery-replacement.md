# Replacing a photo could leave books and frames without their picture

Uploading another bitmap with the same filename offered **Replace** even when a Baby Book or a saved picture frame used the original photo. Both store the filename and the picture's content ID. Replacing the file changed its ID, so the page or frame could no longer find the picture. Replacement also cleared a star or a name the player had given the photo.

[File Manager](../../../../web/babyz/local-files.mjs) now keeps a linked, starred or renamed photo and gives the incoming bitmap a [numbered filename](../../../../web/babyz/photos.mjs). It leaves names from the upload free for their own files, including files from other folders.

When a filename is taken, the importer checks the gallery list for a numbered copy with the incoming bitmap's content ID. This also applies to pictures added to a Baby Book. If `Garden (2).bmp` was deleted and `Garden (3).bmp` still matches, the importer reuses the third file even in a full gallery. A free original filename needs no search. The importer reads the existing content IDs from the list without unpacking every photo.

For other photos, **Replace** checks the latest gallery entry and [saved references](../../../../web/babyz/book-plan.mjs) again. The player can retry the upload if a change during the question prevents the replacement. A reference to a different picture under the same filename leaves the choice open. The [gallery](../../../../web/shared/browser-native-photo-storage.js) checks the content ID during the write. The check for a new star, label or saved reference happens before encoding, so it cannot catch one added in another tab during encoding.

The [File Manager tests](../../../../tests/babyz/babyz-local-files.test.mjs) use generated bitmaps and a generated baby's book. They check the original pictures and the incoming files byte for byte, a frame moved to another room, a star and a custom name, a repeat upload, a full gallery and changes made during the question.
