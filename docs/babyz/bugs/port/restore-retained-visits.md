# Restoring rooms could lose part of a visit

A visit increments when a baby enters the house. On another visit the same day, the updated count and the time until the next diaper change can still be in memory when Restore opens. A ZIP that changed only the rooms kept the earlier values on disk. The outgoing page then stopped saving to protect the incoming house.

[Restore](../../../../web/babyz/backup.mjs) asks each [playing baby](../../../../web/babyz/storage-page.mjs) for its current progress just before writing. A baby supplied by the archive keeps the archive's values. A baby staying in the house contributes its visit only if the saved copy still matches this page. The room and visit changes roll back together if a write fails.

The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs) open generated adoptions and imports with a playmate, refuse the second write, then restore the same ZIP and reopen the house.
