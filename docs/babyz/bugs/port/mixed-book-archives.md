# A Baby Book could take a snapshot from a different ZIP

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Two ZIPs can each contain a book and a different photo called `Garden.bmp`. If one book lacked its photo, [File Manager](../../photos-and-baby-book.md#local-files) could silently fill that page with the other picture. If both pictures were present it could reject both books. A book could also follow a baby imported from a different ZIP.

The [shared importer](../../../../web/shared/browser-file-import.js) groups files under the same folder path. [Babyz](../../../../web/babyz/local-files.mjs) used the archive number to separate those files only when it found a BabyPix folder. It now keeps that number for ordinary book imports too. Loose files stay together and a loose baby can still accompany its exported book ZIP.

When an upload mixes sources of books or pictures, matching a gallery filename alone could select a photo just added from another archive. A page without a matching file keeps its caption and missing filename for **Find**.

The same mix-up could happen between two Baby Book folders in one upload or ZIP. A snapshot marked `§` belongs to its book's folder. The importer now checks how many folders contain books before resolving those pages. When several folders contain books, an absent snapshot stays missing even if an earlier folder added a matching gallery name like `Walk (2).bmp`. Uploading one book on its own still allows a match in the existing gallery.

The [File Manager checks](../../../../tests/babyz/babyz-local-files.test.mjs) use generated books and photos in ZIPs with the same name and modification time. They cover both upload orders, a missing image, loose files, separate baby and book archives and the existing BabyPix layout.
