# Restore could remove the Baby Book of a baby it kept

A backup of the house may predate an adoption. A ZIP from an earlier version may contain room settings and no babies at all. Restore kept the babies outside the replacement set but treated their books as ordinary room settings. Their photos could still be in the gallery while page order and captions were lost.

[Restore](../../../../web/babyz/backup.mjs) now checks the saved names before replacing settings. It retains a later adoption's book and, when the ZIP has no native saves, the books of the native babies left in place. It matches names without regard to case and keeps the actual key and page data. When two babies could own a retained book or an incoming book conflicts, Restore stops before writing. Books with no matching baby still follow the room settings in the backup.

The original check only protected books with saved pages. When neither baby had a book yet, restoring a namesake could leave the first page shared between two babies. Restore now also checks the names of imports and adoptions that would share the stock house, including visitors at Grandma's House. It skips a local record when the ZIP replaces the same identifier. If two babies would share a book, the message asks the player to rename one baby and try again.

The [Baby Book checks](../../../../tests/babyz/babyz-book.test.mjs) cover both kinds of backup, captions and photo references, duplicate names and conflicting pages. The [storage checks](../../../../tests/babyz/babyz-storage.test.mjs) also cover empty books, visitors, a restore over the same identifiers and a retry after renaming that keeps both books and the babies' separate care records.
