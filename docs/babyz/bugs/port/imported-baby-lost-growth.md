# An imported baby could lose new skills on reload

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby could practice walking, talking and other skills in the house, then
lose that practice on reload. The house accepted files with readable basic
care even when it could not locate or recognize the development records.
Only babies with writable stages saved their new skills.

[The house](../../../../web/babyz/storage-page.mjs) now keeps those babies'
new skills and play time alongside each file. If it can read the baby's age
but cannot safely update it in the file, the browser keeps the new age too.
**Download .baby** preserves unfamiliar records. Use
[Back Up](../../storage.md#back-up) to take the full progress with you.

[Generated storage tests](../../../../tests/babyz/babyz-storage.test.mjs)
cover a file without a known layout and one with an out-of-range stage.
They check the downloaded bytes, restored care, practice after reload and
the next day's age and play time after a ZIP transfer.
