# A toy could return to the chest after a rejected slot

The house can open with fewer chest slots than a saved layout had. Two toys can also have records for the same place. A toy that could not take its old slot reappeared in the room, but the record still claimed the slot. It could move back into the chest without a pickup on a later visit.

[The toy](../../../../web/babyz/intercom.mjs) waits until [the chest](../../../../web/babyz/chest.mjs) has loaded. If the chest refuses the saved slot, the toy clears that slot from its record and keeps the rest of its placement and physics. If the browser blocks the write, the change lasts for this visit.

[The room tests](../../../../tests/babyz/room-toys.test.mjs) start with a toy waiting for its chest, refuse the slot and reopen the room with the slot available. A second check changes the saved slot before the refusal and verifies that the newer placement survives.
