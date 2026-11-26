# A pet in front of the suitcase stops the slider drag

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

When a ball of a pet standing in front of the open suitcase is under the cursor, the original pet claims the click, and the suitcase releases the slider knob the player is dragging. This page gives the evidence in the original program and what the port does with it.

*Verified for the code; observed in the port.* Click phases run from the end
of the room's sprite list to its start (Host::RunClicks `4c0b50`). A pet
standing in front of the open suitcase therefore runs before it. When one of
the pet's balls is under the cursor, the pet claims the click for this update
(UserStop, `66a0a4`), whether or not a button is held (PetSprite::RunClicks
`4d2860`). The suitcase's click code (`4e17a0`) then releases every pressed
button, including the slider knob the player is dragging. The knob stays
where it was until the player presses it again, and the held drag pets the
pet. Long, fast strokes are less likely to meet a passing pet than slow,
small ones.
