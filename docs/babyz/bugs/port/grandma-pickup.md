# A baby left for Grandma without a smile or a pickup sound

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

During the [ride to Grandma's House](grandma-departure.md) a baby could say
Grandma, but the first sound and happy expression were missing. A baby sent
straight from the bath could also leave without a diaper.

`FlyOffToGrandmasHouse` at `0x598b42` calls `ResetCharacter` before starting
state 21. It clears the old goals, emotions and grip on a toy. The state
machine sets the current state before running its entry code
(`0x4f8003–0x4f8023`). The sleep check at `0x566858` reads that current state,
so even a baby leaving a nap gets the usual happy expression. An ordinary
hand pickup checks the previous state at `0x53a32b`.

[Entry playback](../../../../web/babyz/entry-playback.mjs) turns the baby
forward and aims the head at −32. It requests sound type 12 at drama 1
(`0x5667ed–0x566833`, action 34 at `0x434e3e`). An earlier sound still
waiting to play keeps its place. The happy emotion about the player has
priority 75 and strength 25 to 75 (`0x5668e4–0x5669de`). The baby tries
the word Grandma when the pickup ends (`0x566f67–0x566fc9`).

The reset also clears the link to the tub at `+0x5444`
(`0x58e494–0x58e4d7`). By the time state 21 checks the baby's
[clothes](../../clothing.md#the-diaper) at `0x5666a5–0x566756`, an undressed
baby with status 2 qualifies for a clean White Diaper. Lifting that baby
out by hand gives a bubble suit. The trip leaves a suit or diaper already
worn in place.

The [playback tests](../../../../tests/babyz/idle-goal.test.mjs) follow the
look, sound order and change of expression. The [bath tests](../../../../tests/babyz/nursery-crib.test.mjs)
start the trip before and after undressing, during the bath and after a
hand pickup. The [installed comparison](../../../../tests/babyz/test_installed_goal_manager.py)
checks the instructions for the reset and state entry.
