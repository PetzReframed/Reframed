# A baby on the floor could take a toy from a high chair

A baby picking a present, gathering toys or looking for a toy to throw
could take one from another baby's tray. A baby building with blocks
could also choose a block on a tray over one on the floor.

The original room search visits the area and character possessions
(`0x5d721d–0x5d73c5`). A high chair keeps its tray in a separate container.
The gift and throw routines check the container at `0x543548` and
`0x54f99f`. The pickup checks again at `0x56fb4f`.

[The house](../../../../web/babyz/entry-playback.mjs) now separates
tray contents from the room search. It checks again just before pickup,
since a player can move a toy while a baby reaches. A seated baby
can still take a toy from its own tray.

The [room tests](../../../../tests/babyz/idle-goal.test.mjs) cover
both trays and a move during a reach. The [feeding checks](../../../../tests/babyz/kitchen-feeding.test.mjs)
exercise seated pickups. The [installed search checks](../../../../tests/babyz/test_installed_event_search.py)
cover the distinctions between loose blocks and toys in containers.
