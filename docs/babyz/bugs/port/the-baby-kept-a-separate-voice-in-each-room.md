# The baby kept a separate voice in each room

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

On the house page each room kept its own copy of the baby's voice, of the count of its updates and of the scripts it stored, so the one baby had seven. This page gives the failure, its cause, the fix and the check that verifies it.

On a house page prepared with the microphone, a baby that had babbled in one room and was carried to another reacted to a sound there as a baby that had never said anything, with action 111 rather than a curious sound. A vocalization left waiting in a room was said when the baby came back to that room rather than in the room it went to. Each heard word and each change of the microphone's level was handled once for every room.

**Cause.** The [playback module](../../../../web/babyz/entry-playback.mjs) binds the baby's place in every room. Each binding made its own voice ([the baby's voice](../../autonomous-play.md#the-babys-voice)), its own count of the shell's updates, which the plans' seconds and drama variable 1's frames read, and its own store of the script each action played last with `playActionStore2`. Each also listened for `babyz-voice-word` and `babyz-voice-sound` on the document. In the original these are fields of the one `BabySprite`, which goes with the player.

**Fix.** `createBabyState` makes the voice, the update count and the stored scripts. The page's pose view makes them once and hands them to the baby's place in every room, and listens once for each of the two events. A heard word goes to the room the player is in ([one baby in every room](../../travel.md#one-baby-in-every-room)). A place bound without the pose view, as in the component tests, makes its own.

**Check.** A test in [`idle-goal.test.mjs`](../../../../tests/babyz/idle-goal.test.mjs) lets a baby babble in one room and hear an unrecognized phrase in a second room that shares its state. The second room draws drama variable 1's urgency from the first room's occurrence and asks for the curious sound 22, and the first room draws nothing. A test in [`house-travel.test.mjs`](../../../../tests/babyz/house-travel.test.mjs) binds the pose view with two rooms and checks that the voice's first draws are made once and that each event has one listener. Run them with `node --test tests/babyz/idle-goal.test.mjs tests/babyz/house-travel.test.mjs`. No browser check plays the voice on the house page.
