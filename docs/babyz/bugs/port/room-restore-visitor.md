# A visiting toy blocked Restore in its home room

Restoring the Attic's room file could put an Alphabet Book there. Restoring
the Nursery next then skipped the Nursery's own book. Restoring the same
two files in reverse order placed both books. A toy carried from its
original room could also gain a duplicate in the room it visited.

[Travelling toys](../../../../web/babyz/intercom.mjs) keep their original
room's storage key. The `destination` in the placement names the room
they moved to. The [room reader](../../../../web/babyz/room-restore.mjs)
had counted every copy against its original room. It also checked only
copies when restoring another room.

[Restore](../../storage.md#bring-toys-from-an-original-room) checks the
destination of each saved copy and the first toy from every eligible
room. A toy returned to the closet can still have an old destination.
It stays put away and leaves that destination free. Records within one
file can still add several copies together.

The [backup tests](../../../../tests/babyz/babyz-backup.test.mjs) generate
two room files, restore them in both orders and repeat after a ZIP
restore. They also move a Rattle, put it away and change the order of
the two rooms that can supply a copy.
