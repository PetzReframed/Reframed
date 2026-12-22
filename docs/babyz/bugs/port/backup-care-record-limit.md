# A household with many adoptions could not back up

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Back Up could refuse a small household ZIP because its list of room settings
also held each baby's care, clothes, words, playmate memories and book. Just
24 adoptions and the first baby could exceed 256 entries.

[Back Up and Restore](../../../../web/babyz/backup.mjs) now allow 1,024
settings within the same 16 MiB. Restore checks the combined count again
when keeping babies already in the house. The limits on native files,
photos and playmate lookups are unchanged.

The [household check](../../../../tests/babyz/babyz-storage.test.mjs) adopts
24 babies, changes their care, teaches them words and gives each a book.
It restores the ZIP in a fresh store and compares every record.
The [archive checks](../../../../tests/babyz/babyz-backup.test.mjs) reject
1,025 entries on export, on restore and when keeping a later import would
push the household over the limit.
