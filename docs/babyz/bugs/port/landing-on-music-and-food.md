# Babies could land on loose records and food containers

The house draws loose records and food containers on separate layers. The search for a clear landing missed both when it gathered the room's large toys.

[Playback](../../../../web/babyz/entry-playback.mjs) includes loose discs, jars and bowls in the same drawing order as the other toys of size 100. A record put away or a jar on a high chair tray cannot block a landing on the floor. A block in a tower belongs to its base.

[Generated drops](../../../../tests/babyz/nursery-entry-playback.test.mjs) check the descent over an overlapping record and food container in either order, then move both out of the way. The [original landing comparison](../../../../tests/babyz/check_original_pickups.py) starts once the obstacle list is ready.
