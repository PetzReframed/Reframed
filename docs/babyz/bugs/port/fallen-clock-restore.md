# Restore hung a fallen Cuckoo Clock on the floor

After [restoring an original room](../../rooms.md#saved-room-records), a
Cuckoo Clock that had fallen could swing its pendulum at floor level.
[Clean Up Toyz](../../toys.md#clean-up-toyz) left it there because it
treated the clock as a wall fixture.

`AlpoInfo::CopyAlpoInfo` (VA `0x5e2bf8`) saves the drawn rectangle.
`Sprite_Cloc` saves and reads its physical flag separately (`0x69783f`,
`0x697a60`). Its release routine (`0x697b97`) uses `DroppedA` and
`RestingA` for a fall, and `MountedA` and `HangingA` for the wall.
Only the last five frames of the fall and the resting frame measure
69 × 80 pixels in the stock filmstrip.

The [browser room reader](../../../../web/babyz/room-restore.mjs) uses
the resting frame when its dimensions match the record and no frame
outside those two groups shares them. It keeps the wall pose for a point,
an unknown size or an ambiguous match.

The [clock tests](../../../../tests/babyz/cuckoo-clock.test.mjs) restore
a clock at the room edge, reopen the room and put the clock away. They
also cover a wall clock and a size shared with the cuckoo's animation.
The [installation comparison](../../../../tests/babyz/test_installed_cuckoo_clock.py)
checks all 68 frame sizes.
