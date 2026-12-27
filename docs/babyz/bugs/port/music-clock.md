# The Record Player and instruments drifted off the house clock

Starting a record just before the next sound cue made the baby wait
another 98 updates for it. Leaving the page idle could also make a
piano or drum forget a quick sequence of notes and miss the invitation
to play along.

The [Record Player](../../songs.md) checks the shell counter at
`+0x67c` for a multiple of 98 while playing (`0x639b14–0x639b4e`).
The [instruments](../../toys.md) lose one hit on a multiple of 14 for
the piano or 28 for the drum. The house now uses the lead baby's update
count for all three. The count advances while that baby is held or
left in a crib. A change of group passes on the position within seven
house minutes, when the sound cues and the minute boundary repeat together.

A duet could still drift if a playmate led it and missed an update.
All parts now read the house frame at the start of the score and at
each strike (VAs `0x6080da` and `0x608c55`). The [jam tests](../../../../tests/babyz/idle-goal.test.mjs)
delay either the leader or the follower and check the piano and drum cues.

The [record tests](../../../../tests/babyz/records.test.mjs) check the
first cue, a hidden room and replay. The [crib](../../../../tests/babyz/nursery-crib.test.mjs)
and [pickup](../../../../tests/babyz/nursery-entry-playback.test.mjs)
tests count cues while the baby is away or held still.
The [piano](../../../../tests/babyz/floor-piano.test.mjs) and
[drum](../../../../tests/babyz/drum.test.mjs) tests separate elapsed
time from house updates and check the third hit that invites a response.
