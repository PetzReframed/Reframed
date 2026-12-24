# Restoring rooms could discard pending care

If the browser refused a meal or a change of clothes, a baby could keep playing with the new values. Restoring a ZIP that contained only rooms then reloaded the house with the older values.

[The page](../../../../web/babyz/storage-page.mjs) already held the latest unwritten change to each record for **Back Up**. [Restore](../../../../web/babyz/backup.mjs) used to read only the visit count and diaper clock from a playing adoption. It now includes pending changes for each baby staying in the house whose stored records still match the visit. If any write fails, the room and baby records roll back together. The open visit can try again.

The [storage regression](../../../../tests/babyz/babyz-storage.test.mjs) gives a generated baby two playmates. It refuses care and clothing writes, changes one playmate's meal in a second tab and refuses the latest outfit during Restore. A retry keeps the other tab's meal and saves the pending changes for the two remaining babies.
