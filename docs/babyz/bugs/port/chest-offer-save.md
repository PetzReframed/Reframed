# A toy a baby accepted could reappear in the chest

## Reproduction

Put the Rubber Star Ball in the chest in the Playroom. Go to the Family Room, take it out and hold it near a baby until the baby accepts it. Reload while the baby still has the ball. The ball could return to its old slot, even if another toy had since taken that place.

## Cause and fix

[The hand](../../../../web/babyz/intercom.mjs) keeps a chest slot reserved during a pickup so cancellation can put the toy back. An accepted offer releases the hand without a drop. The saved record kept the reservation until the baby let go.

When the baby accepts a toy straight from the chest, the hand now clears the matching saved slot and records the receiving room. The [house save](../../storage.md#travelling-toys) keeps a resting position on that room's floor beneath the handoff point. It reuses the packed toy's dimensions and pose so a held animation cannot change the saved bounds. The live toy stays in the baby's hand. A later drop saves its new position as usual.

## Checks

[The room tests](../../../../tests/babyz/room-toys.test.mjs) reopen the saved state immediately after acceptance and again with a second ball in the vacated slot. They also cover refusal, cancellation and an offer beside the edge of a room whose floor offset puts the ground below the screen.
