# An open Baby Book could overwrite newer pages and captions

File Manager can replace a book while its window is open. Turning a page wrote the open window's older copy back to storage, undoing the import. An edit made while File Manager was asking about a replacement could also disappear when the player answered **Replace**.

The [book window](../../../../web/babyz/book.mjs) turns pages without saving. On an edit it compares the [stored book](../../../../web/babyz/book-plan.mjs) with the text it last read or saved. If that copy changed or the browser refuses a write, a typed caption stays in the box for copying or another attempt. Closing the book asks before discarding a caption that still cannot be saved.

[File Manager](../../../../web/babyz/local-files.mjs) checks the book after the replacement question and again when saving the incoming pages. Books use local storage and pictures use IndexedDB. If a book changes while its incoming pictures are being stored, the new pages are refused and pictures already added can remain in the gallery.

The [book window checks](../../../../tests/babyz/babyz-book-window.test.mjs) replace an open book, change it during deletion, refuse a caption write and exercise retry and discard. The [File Manager check](../../../../tests/babyz/babyz-local-files.test.mjs) changes a caption while the replacement question is open and checks that the incoming picture stays out of the gallery. Both use a model of browser storage.
