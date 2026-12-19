# An older tab could overwrite a saved baby

A page kept its own copy of a baby. If two pages started from the same file, feeding the baby in one page and travelling in the other could lose the meal. An open page could also put a baby back after a restore had removed it.

[The storage panel](../../../../web/babyz/storage-page.mjs) compares the saved baby and the records for clothes, diaper and illness with the last values the tab read or wrote. A mismatch stops further automatic writes for that baby. The player can [download the separate copy](../../storage.md#playing-in-two-tabs) before reloading. Restoring a file also stops automatic writes while the page reloads.

[The storage checks](../../../../tests/babyz/babyz-storage.test.mjs) use two pages with a shared store and cover an older page saving after a change or removal. A read followed by a write cannot exclude two simultaneous writes across tabs.
