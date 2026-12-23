# Kitchen shelves refused toys from the Toy Chest

Carry a Rubber Ducky to the Kitchen, open the freezer and release it gently over a free shelf. The Ducky used to fall through. A visiting Rag could go in, but picking it up gave the player a fresh Kitchen copy. The cabinet only knew the toys the Kitchen supplied.

All four [Kitchen cabinets](../../kitchen.md#the-left-and-middle-cabinets) accept a toy with a matching category bit, permission to enter a case and a storage drawing, provided it holds no character. The cabinet mask has every bit set. The [house](../../../../tools/babyz/chest.py) now uses the visiting toy's own strip for the [shelf drawing](../../../../tools/babyz/kitchen_fridge.py). A Block Bucket can go in. A loose block lacks the strip the cabinet needs.

The [shelf](../../../../web/babyz/kitchen-fridge.mjs) keeps a reference to the [original toy](../../../../web/babyz/intercom.mjs). Its room record keeps the slot, so two copies can stay on separate shelves and a book can keep its page. The [Nursery bookshelf](../../../../web/babyz/closet.mjs) still treats that book as taken. A cancelled pickup restores the same toy. Offering it to a baby frees its shelf. If the slot is unavailable on reload, the toy stays in the Kitchen.

[Restore](../../../../web/babyz/room-restore.mjs) used to recognize only Kitchen items in the original cabinet files. A Rubber Ducky in the left cabinet turned back into a Medicine Bottle. Restore now matches the module to a toy in the house and looks up its shelf picture by toy kind. It clears the first contents only after reserving a copy. Toys already in the room, inaccessible shelves and earlier Kitchen saves keep priority.

## Checks

The Pink Rag Doll can already belong to the Kitchen. The cabinet used to skip its shelf record and refuse the doll when the player tried putting it back. A toy with a separate shelf picture now keeps its identity even in the room where it started. A doll already on the floor keeps its place when another copy arrives on a shelf.

The [Kitchen cases](../../../../tests/babyz/kitchen-spoon.test.mjs) cover travel, cancellation, a return to the Toy Chest, two copies, a handoff to a baby and recovery when a slot or drawing is unavailable. Generated cabinet files also test pickup after reload, two shelf copies and one loose copy in the same import, and a left cabinet that cannot open. The [closet cases](../../../../tests/babyz/closets.test.mjs) cover a unique book inside a cabinet.

The [installation comparison](../../../../tests/babyz/test_installed_fridge.py) checks the cabinet's storage strip and sprite pointers in `SpriteCabinet::MoveAlpoInside` (VA `0x65cbb3–0x65cd2a`) and the shelf placements from the Beach Ball, Alphabet Book, Cuckoo Clock and picked Tulip strips. These checks do not compare live play in the browser with the original game.
