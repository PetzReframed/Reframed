# A toy could return to the chest after a rejected slot

The house can open with fewer chest slots than a saved layout had. Two toys can also have records for the same place. A toy that could not take its old slot reappeared in the room, but the record still claimed the slot. It could move back into the chest without a pickup on a later visit.

[The toy](../../../../web/babyz/intercom.mjs) waits until [the chest](../../../../web/babyz/chest.mjs) has loaded. If the chest refuses the saved slot, the toy clears that slot from its record and keeps the rest of its placement and physics. If the browser blocks the write, the change lasts for this visit.

The [Spoon](../../../../web/babyz/spoon.mjs) goes back to the Kitchen. If the room cannot run its fall yet, the Spoon starts on the floor. It asks the Kitchen to save immediately, so even a quick reload keeps it out of the chest. The [Kitchen](../../../../web/babyz/kitchen-fridge.mjs) finishes loading the other utensils and cabinet contents before it writes the inventory.

The [Record Player](../../../../web/babyz/records.mjs) keeps its mounted record when its slot is unavailable. A refused loose record goes back in the cabinet. When the chest loads first, the player waits until all loose records have their places before it saves the correction. When the chest loads last, it checks each reserved place and the player saves any refusal then.

## Checks

[The room tests](../../../../tests/babyz/room-toys.test.mjs) start with a toy waiting for its chest, refuse the slot and reopen the room with the slot available. A second check changes the saved slot before the refusal and verifies that the newer placement survives.

[The Kitchen tests](../../../../tests/babyz/kitchen-spoon.test.mjs) load two Spoons claiming one place, then reload with the place free. [The record tests](../../../../tests/babyz/records.test.mjs) cover a full chest and a smaller chest with a mounted record and loose records. Both suites cover the two loading orders.
