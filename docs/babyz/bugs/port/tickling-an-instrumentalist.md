# Stroking a baby could interrupt music practice

Starting a stroke on the floor and moving over a baby at the Drum could make the baby drop the instrument. At the Floor Piano the same stroke could interrupt a phrase. The [house](../../../../web/babyz/entry-playback.mjs) started an ordinary [tickle](../../autonomous-play.md#tickling) during the music.

In the original, state 39 sets byte `0x51e0` for the Drum and Floor Piano except during claps (actions 549 and 504). It checks for a stroke on the top half of the baby (`0x60563d–0x60570e`). The next call to `HandleTickling` clears the byte and returns before it can release a toy or start state 49 (`0x55b638–0x55b652`).

The house checks the instrument and current action on each update. The hand can stroke the baby's upper body during [music practice](../../autonomous-play.md#playing-music). The baby keeps playing and can still learn the next skill. A clapping playmate follows the ordinary tickle rules. Pressing directly on the baby still picks it up.

[Room tests](../../../../tests/babyz/idle-goal.test.mjs) move a pressed pointer from the floor to the midpoint and just above it, then follow the next notes, the Drum attachment and the musician's advance to stage 4. They also stroke a clapping playmate. The [installed comparison](../../../../tests/babyz/test_installed_play_music.py) identifies the two instruments, the clapping exception and the guard in the executable.
