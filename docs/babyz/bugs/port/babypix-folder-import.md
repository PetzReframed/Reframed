# A folder import could lose a BabyPix photo or show another picture

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The original camera writes numbered photos to `BabyPix` (`BabyPhotos::GetUniquePhotoName`, `0x503cd3`). Add Page to End starts there and saves the selected path (`0x4fccbf`, `0x500ee1`). A snapshot marked with `§` lives beside the book in `Baby Book/<name>`. The original resolves those names separately (`BabyBook::strip_snapshot_filename_flag`, `0x4fd91c`).

The [shared importer](../../../../web/shared/browser-file-import.js) groups files by directory. [File Manager](../../../../web/babyz/local-files.mjs) could finish a book before reaching BabyPix. Searching by filename alone could also select a snapshot or gallery photo with the same name.

When the player [uploads both folders](../../photos-and-baby-book.md#local-files), File Manager reads the book references first. It compares the last folder name and filename without regard to case and uses only files in the upload. It never opens a path written in a book. The parent folders and archive identify the matching BabyPix directory. A missing picture leaves the caption and an empty photo. Duplicate candidates or an unreadable requested bitmap stop the book import. Other photos still go through the usual gallery checks.

The gallery can hold both pictures under separate numbers. A retry reuses matching files, including a picture already kept before the browser refused to save a book. [File Manager tests](../../../../tests/babyz/babyz-local-files.test.mjs) cover both folder orders, independent ZIPs, a numbered baby, conflicting pictures, a changed caption, a refused write and a nearly full gallery.
