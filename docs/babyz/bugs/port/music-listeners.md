# A baby in a high chair could turn toward the Record Player

A record or instrument could interrupt a baby in a high chair. On the floor, moving the Record Player after the music started left the baby looking at the old spot.

The [original event list](../../autonomous-play.md#other-events) only accepts room broadcasts for babies hosted by the room. A high chair takes over as soon as the drop starts. [The house](../../../../web/babyz/entry-playback.mjs) skips the broadcast for that baby and lets a listener on the floor follow the current center of the player through the same look as other moving toys.

[Kitchen tests](../../../../tests/babyz/kitchen-feeding.test.mjs) check both chairs during the drop and after seating, with the same spot on the floor as a control. [Glance tests](../../../../tests/babyz/glance.test.mjs) move the player between the music event and the look.
