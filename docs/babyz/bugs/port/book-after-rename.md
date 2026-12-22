# Changing a baby's name could leave the book behind

Baby Books use a name as their key. The chooser used to list an adoption only while it was active or had a saved book. It compared names without case, but opening the selected name looked only for an exact spelling. Saving a new name could leave all the pages under the old one.

The [book window](../../../../web/babyz/book.mjs) now lists the names of all readable adoptions and native saves. [Reading and saving pages](../../../../web/babyz/book-plan.mjs) follows the same comparison. The [house](../../../../web/babyz/storage-page.mjs) checks for a name or book already in use. It copies the pages before saving the new name and removes the old key only after the save succeeds. If storage refuses the change or another tab has saved the baby, the old book stays intact.

The [storage checks](../../../../tests/babyz/babyz-storage.test.mjs) exercise both failed writes and successful renames. The [window checks](../../../../tests/babyz/babyz-book-window.test.mjs) open a differently capitalized book for an inactive adoption.
