# A dirty diaper could miss the pail without a mouse move

Lifting a dirty diaper over the pail in the Clothes Closet left the lid closed until the pointer moved. The keyboard could set the diaper down without ever asking the pail to take it.

The original room checks the held diaper in `RunClicks` (RVAs `0x1c5e–0x1cf2`) and takes a gentle drop through `GetDropTest` and `MoveAlpoInside` (RVAs `0x16a0–0x17de`). The [hand](../../../../web/babyz/intercom.mjs) now sends the center of the held frame to the [pail](../../../../web/babyz/diaper-genie.mjs) on pickup as well as movement. A keyboard release uses the same gentle drop. The [pail tests](../../../../tests/babyz/diaper-genie.test.mjs) check a stationary pickup, cancellation and both kinds of diaper.
