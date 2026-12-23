# Changing the group let a baby try standing again too soon

Taking another baby out to play rebuilt the first baby's behavior with no memory of the last attempt to stand. It also restarted the period in which a baby is likely to ask for the player.

[Play Together](../../storage.md#play-together) now carries the age of each mark to the same baby. Standing practice can start again at 1,680 shell updates and a request for the player at 420. After picking up a baby that asked for the player or finishing a search for a toy, another search has to wait 1,680 shell updates. All three clocks run in the hand and while the player is away. Only the baby's own updates count toward the first 2,520 updates of a visit. A new arrival starts its own timers.

[Playback](../../../../web/babyz/entry-playback.mjs) measures elapsed frames before the group changes. A mark from the previous minute can have a negative frame number after the clock restarts. [Group tests](../../../../tests/babyz/babyz-storage.test.mjs) switch twice across a minute boundary. [Behavior tests](../../../../tests/babyz/idle-goal.test.mjs) check the last update of each wait.
