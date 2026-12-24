# Importing a baby lost its food and toy preferences

A baby imported into the house kept its current favorite food and toy but lost the lists of favorites and dislikes used for comfort, refusal and speech. Walking could also lower the baby's weight toward the starting value of the stock baby.

The [save reader](../../../../web/babyz/save-layout.mjs) reads the [starting weight and four lists](../../save-layout.md#current-favorites) when the whole save has a recognized layout. [House storage](../../../../web/babyz/storage-page.mjs) keeps the stock starting weight separate so another baby playing in the same room still receives its own values.

The [house test](../../../../tests/babyz/babyz-storage.test.mjs) brings two generated imports and a stock baby into one room, then backs them up and restores them. The [layout tests](../../../../tests/babyz/nursery-save-copy.test.mjs) check invalid entries, different appearance caches and a second baby in the same file.
