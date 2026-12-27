# Changing playmates woke a baby on the floor

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby asleep on the floor or on a pillow could start the entrance walk when [Play Together](../../storage.md#play-together) added another baby. The original checks which babies are already playing (`CheckForAdoptedBabyz`, `0x60e6ad` and `0x60f476`). The browser rebuilt the room and kept the baby's care clock but lost the nap.

The [household](../../../../web/babyz/storage-page.mjs) now keeps each settled sleeper's room, location, turn and sleep action in the continuing visit. [Playback](../../../../web/babyz/entry-playback.mjs) restarts the action on the baby's back or tummy. It skips the entrance and the first yawn without awarding energy for an unfinished sleep cycle. The baby can wake up or be picked up as usual. Unlike [a baby in the crib](keeping-the-crib-on-group-changes.md), a baby on the floor follows the group to another room.

The [group tests](../../../../tests/babyz/babyz-storage.test.mjs) follow the sleeping baby through a change of playmates. The [nap tests](../../../../tests/babyz/nursery-crib.test.mjs) check both sleep positions, energy and rejection of a different room or invalid pose.
