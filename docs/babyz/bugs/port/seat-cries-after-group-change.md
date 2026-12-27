# A baby forgot its last seat cry when the play group changed

A baby who recently cried to get out of a seat can ask to get out again in another seat. Adding a friend through [Play Together](../../storage.md#play-together) used to restart the wait, even when the same baby stayed in play.

The high chair, couch, crib, changing table and bath all read the same last cry at `+0x51b0`. A cry counts for fewer than 30 seconds, or 420 shell updates (`0x5c4e96`, `0x5c7331`, `0x5c7a4c`, `0x5c896e`, `0x5c9b89`). [Playback](../../../../web/babyz/entry-playback.mjs) passes the age of that cry through the group change for each baby who stays. Time in a crib in another room counts toward the wait.

The house also keeps its place in the current minute. A crying baby on the floor or on a pillow looks for its next goal every 70 updates (`0x5572ea–0x557337`). The [crib](../../sleep.md#the-crib-and-travel) keeps the time left until the next check while the player is away.
