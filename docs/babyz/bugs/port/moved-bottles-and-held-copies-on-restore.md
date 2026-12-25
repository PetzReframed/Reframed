# Room restore could duplicate a moved Milk Bottle or a held utensil

Importing original `.lkv` room files through **File → Restore** could add a second Milk Bottle in a room where the Nursery bottle had already travelled, or add another bottle in the Nursery when a Kitchen bottle was already visiting there. Restoring a room while a baby or the player's hand held, or had just dropped, a copied Milk Bottle, Spoon, food container or room toy could also duplicate or reposition that active copy.

[Room restore](../../storage.md#bring-toys-from-an-original-room) merges placements from `AlpoInfo.lkv` files into the house's existing toy and [Kitchen food](../../../../web/babyz/kitchen-fridge.mjs) records. The [room reader](../../../../web/babyz/room-restore.mjs) checked whether the Nursery bottle still sat in the Nursery, but did not check whether `nursery-milk-bottle` had travelled to the restored room or whether a Kitchen bottle record was already visiting the Nursery. Its live-scene check also inspected only the base template element by ID, missing cloned closet and travelling copies that were held or falling in the open room.

The [room reader](../../../../web/babyz/room-restore.mjs) and [Kitchen planner](../../../../web/babyz/kitchen-fridge.mjs) now recognize a Nursery bottle that moved to the restored room and a Kitchen bottle already placed in the Nursery, and check live room copies of bottles, Spoons, food containers and movable toys for an active holder or fall before importing file placements.

The [Kitchen and room restore tests](../../../../tests/babyz/kitchen-spoon.test.mjs) verify that **Restore** skips a moved Nursery or Kitchen bottle and leaves held or falling copied bottles, Spoons and jars untouched.
