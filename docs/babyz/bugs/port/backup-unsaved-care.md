# Back Up could miss the latest care after a refused write

If the browser refused to save a meal or change of clothes, play continued with the new values. Back Up read the older values from storage and reported a successful download.

[The page](../../../../web/babyz/storage-page.mjs) keeps the latest unwritten value for each baby record during the visit. Back Up retries those changes before making a ZIP. If a write still fails, or another tab has changed the baby, Back Up stops and explains why.

[The storage tests](../../../../tests/babyz/babyz-storage.test.mjs) simulate full storage for an adoption and a saved baby, restore space and check the meal and final outfit in the downloaded backup. They also check that the diaper, illness and favorites in the file and browser settings agree after a retry. A separate test writes a newer meal from another tab before the retry.

Pending changes live in the open page. If a write fails, free space and use Back Up before closing the page.
