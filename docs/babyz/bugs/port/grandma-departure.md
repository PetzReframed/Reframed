# Babies disappeared on the way to Grandma's House

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Sending a baby to Grandma's House reloaded the room immediately, even when the
baby was in front of the player. The original game calls
`FlyOffToGrandmasHouse` at `0x598b42` for a baby in the current room.

The [house](../../../../web/babyz/storage-page.mjs) saves the visit and closes
the Babyz menu when the selected baby or [playmate](../../../../web/babyz/house-playmates.mjs)
starts the ride. The [hands](../../../../web/babyz/entry-playback.mjs) lift
the baby by universal ball 17 toward a point 1,000 pixels left of the room
and 200 above the centre of the drawing. At the end of the pickup the baby
requests the word for Grandma once and repeats the still hold. The household
updates in place without reloading the page when the drawing clears the left
edge or the flight runs out of updates.
An interrupted ride finishes the switch once. A baby away from the room,
a pose without pickup frames or reduced motion skips the ride.

The [instruction comparison](../../../../tests/babyz/test_installed_goal_manager.py)
checks state 21, its destination, deadline, actions and speech. The
[playback tests](../../../../tests/babyz/idle-goal.test.mjs) check the moving
anchor, speech and interruption. The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs)
check when the visit becomes durable. The [hosted house check](../../../../tests/babyz/check_playmates.py)
looks for both hands and follows the anchor before checking the new roster.
