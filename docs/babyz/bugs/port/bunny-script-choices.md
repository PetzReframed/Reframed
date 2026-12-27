# Bunny motions changed the yard's next random choice

[Babyz](../../README.md) | [The bunny](../../toys.md#the-bunny)

When the Back Yard bunny watched a baby, choosing between its two watching motions
used random numbers intended for the room. This could change the timing of the
next bird call or which way the bunny ran.

Each [visit](../../../../web/babyz/bunny.mjs) now starts with the same kind of
[150-value script table](../../autonomous-play.md#the-script-queue) as a baby.
The yard still chooses the entry side, target and repeat counts. The table picks
the script for each action, including the three variants of action 43 and the two
motions of action 5. Even a single choice advances the table.

The original chooses each motion before queuing its transitions. Each transition
asks for a fresh choice through slot +0xc4, so it advances the table before the
next repeat. The [visitor tests](../../../../tests/babyz/bunny.test.mjs) follow
two visits through the same transition with different choices. The
[installed comparison](../../../../tests/babyz/test_installed_bunny.py) checks the
watching calls, the transition request and the scripts converted from the game.
These checks do not establish an identical sequence of events in a running game.
