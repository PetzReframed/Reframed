# A restored toy could fall at the wrong speed

The original loader applies all 39 adjectives in each room record (`0x5e2d6e–0x5e2d94`). The [browser reader](../../../../web/babyz/room-restore.mjs) could restore a toy's position and bounce while losing its gravity and signed floor offset. A ball with gravity 25 could accelerate twice as fast as it should.

The [toy controls](../../../../web/babyz/intercom.mjs) now use those settings for an ordinary movable toy with a valid placement. Gravity must be between 0 and 100 and the offset within one room height in either direction. They travel with the saved copy. A fresh copy from the closet keeps the original settings. When gravity is zero a flight can last indefinitely, so closing the page keeps the last displayed position.

The first Nursery bottle and the Kitchen's loose bottles, spoons, jars and bowls use separate controls. Each copy keeps its own [motion settings](../../../../web/babyz/crib-toys.mjs) through a room change or a trip to a shelf. Food can also keep its saved friction. A bottle or spoon chooses friction again when tossed or put down. An original cabinet record that names only a toy and a slot has no saved motion to apply.

[Room tests](../../../../tests/babyz/nursery-intercom.test.mjs) check a drop, a negative offset, zero gravity and invalid settings. [Closet tests](../../../../tests/babyz/room-toys.test.mjs) compare a new ball with the restored one. [Feeding tests](../../../../tests/babyz/kitchen-spoon.test.mjs) move separate copies between rooms and compare a shelf item with one from the closet. [Backup tests](../../../../tests/babyz/babyz-backup.test.mjs) cover separate placements through a ZIP.
