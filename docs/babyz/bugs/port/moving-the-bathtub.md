# The bathtub was fixed to the floor

In the Clothes Closet, dragging the bathtub did nothing. Only the water and the toys in the bath could move. The [room preparer](../../../../tools/babyz/bathtub.py) had painted the back of the tub into the room picture.

The original checks for a baby before allowing a grab (`BathTub.toy` RVAs `0x1cdd` and `0x16e0`). A toy on either side can come along. The [hand](../../../../web/babyz/intercom.mjs) now carries the original back and water together. The [bath](../../clothing.md#the-bath-on-the-pages) follows their new position, including the baby's seat and both floating toys. A drop over a closet reaches the tub first, even when the nearer slot is busy.

The [stock comparison](../../../../tests/babyz/test_installed_bath.py) checks the instructions, pictures and frame positions in both layouts. The [toy cases](../../../../tests/babyz/room-toys.test.mjs) cover pickup, cancellation, a throw, a busy slot, Clean Up and reopening. The [bath cases](../../../../tests/babyz/nursery-crib.test.mjs) follow the baby's glide, drip and bubbles. The [hosted check](../../../../tests/babyz/check_built_house.py) drags the bathtub and measures the back, water and seat in the room.
