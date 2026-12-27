# The Red Toy Car could hit a toy that went back in a cabinet

If a drag from a Kitchen cabinet or the refrigerator was interrupted, the toy went back to its shelf. The Red Toy Car could still crash where the hand had last held the toy. The Watering Can could find it there too.

The [cabinet](../../../../web/babyz/kitchen-fridge.mjs) gives the hand a temporary copy. Cancelling the drag removed its drawing and restored the shelf, but the copy still answered the room's requests for toys at a point. [The release handler](../../../../web/babyz/intercom.mjs) now marks the copy as put away before returning it to the shelf. The next pickup can reuse its ID safely.

## Checks

The [Kitchen test](../../../../tests/babyz/kitchen-spoon.test.mjs) moves a Sponge from a wall cabinet into the refrigerator, reloads and drags it out. It checks the car's collision query at the hand, interrupts the drag and checks that the shelf has its Sponge back. Neither the car nor the can finds anything at the last drag point. After another pickup the car finds exactly one Sponge there.
