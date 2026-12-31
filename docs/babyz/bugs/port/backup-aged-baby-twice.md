# A baby could age twice after a backup made with full storage

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

When play resumed on a new day and storage was full, a backup could contain
today's age and play time in the `.baby` file alongside yesterday's launch
day. Opening the restored house that same day could age the baby again and
erase the minutes already played.

[The storage page](../../../../web/babyz/storage-page.mjs) keeps a pending
launch day until it can save both records. It writes the day first and
undoes that change if the browser refuses the file and neither record has
since changed. [Back Up](../../storage.md#back-up) includes the pending day
even if storage is still full.

[Generated storage tests](../../../../tests/babyz/babyz-storage.test.mjs)
cross local midnight and play for five minutes. They check the age and time
after restoring the ZIP and after a meal saves the visit when space returns.
They also refuse each write separately and check that the previous visit
survives.
