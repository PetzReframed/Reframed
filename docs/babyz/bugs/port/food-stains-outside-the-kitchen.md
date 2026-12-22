# Food stains outside the Kitchen

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A [Spoon and Sponge](../../kitchen.md#food-stains) could travel in the toy chest, but food flung from that Spoon skipped the destination room's wall and floor checks. The Sponge also looked for the Kitchen's drawing layer before starting to scrub.

The [original collision routine](../../../../tests/babyz/test_installed_kitchen.py) asks the current Area for rows 10 and 11 (`0x626ea7`, `0x627138`). The [food controls](../../../../web/babyz/kitchen-fridge.mjs) use those [room rectangles](../../rooms.md#ledges-and-adjacency-regions) and keep separate marks and timers for each room. Opening a window hides the stains on its pane. The [Sponge](../../toys.md#the-sponge) can reach them again after the window closes.

The [food tests](../../../../tests/babyz/kitchen-fridge.test.mjs) fill the Kitchen to its limit, fling food in the six other rooms, reload and wipe a mark in just one of them. They also check that the Attic wall, the Back Yard ground and an open Nursery pane stay clean. The [room toy tests](../../../../tests/babyz/room-toys.test.mjs) check the held Sponge against visible and hidden marks.
