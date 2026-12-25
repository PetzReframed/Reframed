# Removing a Baby Book page could erase a photo still in use

An owned snapshot can also appear on another page, including one in a different book. **Delete this Page** and **Change Photo** could delete the picture before the book saved. A refused write left the original page without its picture. Even a successful write could leave another page without its copy.

The [book window](../../../../web/babyz/book.mjs) saves the changed pages first. It asks about removing the old picture only if the [stored books and frames](../../../../web/babyz/book-plan.mjs) have no remaining reference to that gallery name and content ID. It checks again after **Yes**. An unreadable book or camera frame prevents deletion through this command. The [gallery](../../../../web/shared/browser-game-photo-gallery.js) checks the picture's identity and protects starred photos during deletion.

A [frame made from a gallery photo](../../photos-and-baby-book.md#local-files) uses the same snapshot as the page. The book could offer to delete the file while it was hanging in a room. The check now includes saved frames, even after a trip to another room. A frame pointing to a different picture under a reused name leaves the choice open.

Choosing the current picture in **Change Photo** leaves it in place. If a picture disappears or changes while the chooser is open, the player can pick again.

The [book window checks](../../../../tests/babyz/babyz-book-window.test.mjs) use a model of IndexedDB. They cover a refused save, two pages sharing a snapshot, another book or a frame taking the photo while the deletion question is open, a travelling frame, an unchanged selection, a removed selection and deleting a snapshot that no page uses.
