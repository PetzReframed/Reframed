# A moving toy could overwrite its restored place

Close a room while a ball rolls and the game finishes the roll to save its resting
position. Restoring a backup also closes the page. If the backup put the ball in
the Toy Chest, the old room could write the floor position over that slot.

After [Restore](../../../../web/babyz/storage-page.mjs) replaces the rooms, the
[outgoing page](../../../../web/babyz/intercom.mjs) skips the last toy updates and
position writes. Ordinary reloads, a refused restore and importing care alone
leave the room in charge of its toys.

The regressions cover a [rolling ball](../../../../tests/babyz/ball-roll.test.mjs),
a [falling jar](../../../../tests/babyz/kitchen-spoon.test.mjs) and the
[room restore controls](../../../../tests/babyz/babyz-storage.test.mjs).
