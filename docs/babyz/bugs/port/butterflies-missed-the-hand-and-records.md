# Butterflies missed the hand and records

A butterfly in the Back Yard could fly away from the hand but never approach it. In the Family Room it could pass over a loose record or the Record Player without ever choosing either. The [butterfly controls](../../../../web/babyz/butterflies.mjs) searched only the drawings of ordinary movable toys.

The [original search](../../toys.md#the-flowers-and-the-butterflies) includes the cursor and stationary toys that belong directly to the room. A visitor now follows the pointer, can land when the hand stays still and takes off again at the nearby hand check. Putting a disc on the player removes that perch. A toy carried by a baby or placed inside a container also leaves the search.

The [generated room cases](../../../../tests/babyz/butterflies.test.mjs) exercise hand movement, landing, takeoff, touch release, mounting a record and moving a player. The [installation comparisons](../../../../tests/babyz/test_installed_room_scenes.py) cover the room's cursor, speed checks, toy flags and the search in `Flowers.toy`.
