# Babies could enter a room on top of one another

The single-baby travel plan draws a random height. Drawing independently for every baby could put two or three of them in the same place. On subsequent visits that could make a playmate hard to see or pick up.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now takes the selected baby's index and the number of places in the room. It uses [the group heights](../../travel.md#arriving) from the original travel plan. A baby asleep in the Nursery keeps its place in that order.

[Travel tests](../../../../tests/babyz/house-travel.test.mjs) cover pairs, groups of three, a shallow room, the Back Yard and the margin at 150 pixels. [The house check](../../../../tests/babyz/check_playmates.py) follows three babies through all seven rooms and checks their visible frames and positions.
