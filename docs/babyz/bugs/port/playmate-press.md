# A press on a playmate reached the record behind it

The selected baby's handler ran before the Family Room's record player. A guest joined later, so a press on that baby could reach the record player first. Picking up the wrong object depended on which baby was in front.

[Entry playback](../../../../web/babyz/entry-playback.mjs) registers one press handler for the room. It tests the visible babies in drawing order, lets the frontmost hit take the press and leaves misses to the usual room controls.

The [overlapping pickup test](../../../../tests/babyz/nursery-entry-playback.test.mjs) puts a room listener between two babies, swaps their depth and checks that only the visible baby is lifted.
