# Kitchen cabinets refused a Rag or Medicine Bottle from another room

A Rag or Medicine Bottle from the Clothes Closet could fall to the Kitchen floor even when the player released it over a free shelf. A copy from the Kitchen went in normally.

The [cabinet](../../../../web/babyz/kitchen-fridge.mjs) needs two positions. The toy's centre must be inside the open cabinet and the hand must be over a free slot in that cabinet. [The toy](../../../../web/babyz/intercom.mjs) sent the hand position only when its original room was the Kitchen. It now sends the hand position with the drop wherever the toy started.

After the cabinet accepts the toy, its shelf keeps the kind and slot. The original room puts away its toy or removes its closet copy. Taking it back out gives the hand a fresh copy from the Kitchen. Cancelling that pickup puts it back on the same shelf.

## Checks

The [Kitchen tests](../../../../tests/babyz/kitchen-spoon.test.mjs) carry a Rag to a wall cabinet and a Medicine Bottle to the freezer. They check the original room's records, reload the Kitchen and cancel a pickup. A closed cabinet or occupied slot leaves the visiting toy in the Kitchen.

The [installation comparison](../../../../tests/babyz/test_installed_fridge.py) checks the two toys' cabinet flags, the open door and centre checks in `SpriteContainer::GetDropTest` (VA `0x665809`) and the slot under the hand in `SpriteCabinet::MoveAlpoInside` (`0x65cbb3`). The browser still stores only the [supported Kitchen kinds](../../kitchen.md#the-left-and-middle-cabinets).
