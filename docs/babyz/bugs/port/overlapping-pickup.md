# A toy behind a baby could take the press

A moving baby is drawn on a layer that lets the pointer reach the room
underneath. A toy behind a baby could therefore get a press before the
baby did. A right drag could open a context menu instead of lifting the baby.

The [room input code](../../../../web/babyz/entry-playback.mjs) checks the
front baby's actual shape and the [drawing order](../../rooms.md#the-draw-order-on-the-pages)
before a movable toy starts handling the press. A toy in front keeps
priority. A miss through a gap in the baby's shape also reaches the toy.

`Host::FixZOrder` writes the list at `+0x110` in drawing order.
`Host::RunClicks` starts at the last sprite in that same list. The
[original instructions](../../../../tests/babyz/test_installed_crawl.py)
also show why a [landing](landing-clearance.md) uses the other direction.
[Generated presses](../../../../tests/babyz/nursery-entry-playback.test.mjs)
check both orders, the edge of the ball, mouse buttons and Right tap.
