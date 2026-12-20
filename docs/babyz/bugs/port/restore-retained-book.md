# Restore could remove the Baby Book of a baby it kept

A backup of the house may predate an adoption. A ZIP from an earlier version may contain room settings and no babies at all. Restore kept the babies outside the replacement set but treated their books as ordinary room settings. Their photos could still be in the gallery while page order and captions were lost.

[Restore](../../../../web/babyz/backup.mjs) now checks the saved names before replacing settings. It retains a later adoption's book and, when the ZIP has no native saves, the books of the native babies left in place. It matches names without regard to case and keeps the actual key and page data. When two babies could own a retained book or an incoming book conflicts, Restore stops before writing. Books with no matching baby still follow the room settings in the backup.

The [Baby Book checks](../../../../tests/babyz/babyz-book.test.mjs) cover both kinds of backup, captions and photo references, duplicate names and conflicting pages.
