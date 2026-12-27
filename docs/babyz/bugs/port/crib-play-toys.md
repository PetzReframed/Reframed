# Toys fell through the Nursery crib

A player could seat a baby in the crib, but a toy released there fell to the floor. The room exposed only the baby's ledges. A toy needs the separate drop rectangle derived from the front of the crib.

The [Nursery](../../nursery.md#toys-in-the-crib) supplies that rectangle to the [toy handler](../../../../web/babyz/intercom.mjs). The crib keeps each eligible toy behind the bars until pickup, including after a room change or reload. Gravity, floor pickup and Clean Up Toyz leave it there.

The [Milk Bottle](../../../../web/babyz/milk-bottle.mjs) and [Spoon](../../../../web/babyz/spoon.mjs) could still fall through because their separate feeding controls only checked the high chair. Both now check the [crib](../../../../web/babyz/crib-toys.mjs) after the Toy Chest. A Kitchen save during a pickup keeps the earlier crib place until release. Only an explicit crib record restores the toy behind the bars. A loose toy at the same coordinates stays loose.

The [jars and bowls](../../../../web/babyz/kitchen-fridge.mjs) had the same problem. They use the same ten places. A dip can change the size of the drawing. The crib fits each frame between the bars and saves the resting bounds. A fresh copy from the Kitchen closet starts with its own place.

The [generated cases](../../../../tests/babyz/kitchen-spoon.test.mjs) carry a toy from another room, reload it, cancel a pickup and take it back to the Kitchen. They also check capacity, edges and the seated bear. The [drawing test](../../../../tests/babyz/draw-order.test.mjs) lifts each toy through the bars and releases the front layer once the crib is empty.
