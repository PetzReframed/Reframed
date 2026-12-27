# A baby could hide the food or the Block Bucket

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../rooms.md#bugs)

A baby set down at a food jar could cover the jar while reaching into it. The same thing could happen at a Block Bucket. A tower could cover its builder.

## Cause and fix

The [room's ordinary sort](../../rooms.md#the-draw-order-on-the-pages) preserves the order of two drawings that overlap. The original also asks for a fresh comparison during food and block play, then checks which side of the baby the toy ended up on.

The [playback](../../../../web/babyz/entry-playback.mjs) identifies the container during the landing and food fight, the bucket during the landing and block play, and the base during block play. The [room](../../../../web/babyz/draw-order.mjs) moves a toy only when it ended up on the wrong side. It sorts the whole tower as one drawing before assigning levels to the individual blocks. A toy taken away, picked up or replaced by a new copy loses the old place relative to the baby.

## Checks

The [playback tests](../../../../tests/babyz/idle-goal.test.mjs) cover the two block landings, reaching into a bucket, taking the base away and moving the food out of reach. The [room tests](../../../../tests/babyz/draw-order.test.mjs) distinguish ordinary sorting from the extra move, keep the held block with its baby and exclude hidden or replaced toys. The [installation comparison](../../../../tests/babyz/test_installed_room_scenes.py) checks the original marks and the two conditional moves. These checks do not establish the order of simultaneous grabs in a running original game.
