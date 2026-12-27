# A food splat stayed hidden after leaving the Kitchen

The microwave hides a mark over its door while heating. Leaving the Kitchen
turns the oven off silently. The marks used to follow the sound cue, so the
hidden splat still occupied a slot but the Sponge could no longer reach it.

The [Kitchen](../../../../web/babyz/kitchen-fridge.mjs) now updates the
marks when the oven changes state. A silent stop reveals the mark just like a
stop at the end of the cycle.

The [Kitchen test](../../../../tests/babyz/kitchen-spoon.test.mjs) starts
with a saved mark, leaves while a jar is heating and checks that no sound
plays on departure. It wipes the mark on return and reloads the saved room.
