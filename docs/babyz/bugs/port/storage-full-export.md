# Full browser storage blocked downloads of the latest visit

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

When the browser ran out of space, a meal or a change of clothes could stay
in the open room. Back Up and Download adoption retried that same write
before making the file. As long as the store was full, the player could
lose the visit by closing the game.

For a `QuotaExceededError`, [the page](../../../../web/babyz/storage-page.mjs)
checks every playing baby's records against the open visit. A newer save
in another tab still stops the download. The page can then use pending
changes in the file and warn that the browser still needs space.
[Back Up](../../../../web/babyz/backup.mjs) includes new settings, such as
a first outfit, even when the browser never had room to create their keys.
The usual file checks and size limits still apply.

[Generated storage tests](../../../../tests/babyz/babyz-storage.test.mjs)
restore ZIPs made under quota pressure and check two playmates, a new
outfit, learned words and care in a native save. They also check adoption
downloads, File Manager, another tab's changes and a successful retry
when space returns.
