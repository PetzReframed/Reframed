# Waving a toy went unnoticed

Waving a ball across the room could leave a baby babbling. Only letting go of the ball sent a throw or drop event. Holding a toy close to the baby's face could start a separate reach.

[The hand](../../toys.md#the-hand-and-a-toy) now sends event 4 after a wave. `BabyGoalPlayWithSprite::Filter` gives the event priority 98 with the cursor as the second sprite (`0x54a65e–0x54a690`). The baby can walk toward the toy and choose the ordinary pickup or swat.

The cursor can hold a toy whose host is still the room. The running pickup plan checks the host (`0x56fb4f`). At the pickup frame, `AttachSprite` calls `SetGrabbing` (`0x55ca87`, `0x5d8096`), which clears the previous cursor grip (`0x642b58–0x642bfe`). A swat follows the [toy's own use rule](../../toys.md#what-a-used-toy-does). The page ties the wave to one drag so a second grip is safe from an earlier reach.

[Room toy checks](../../../../tests/babyz/room-toys.test.mjs) cover timing, cancellation and handoff. [Playback cases](../../../../tests/babyz/idle-goal.test.mjs) cover interruption, pickup, a swat and putting the toy away. [The installation comparison](../../../../tests/babyz/test_installed_event_search.py) follows the cursor's update, the priority and the pickup calls.
