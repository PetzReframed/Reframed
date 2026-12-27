# A hatchling could not finish its jump through the moved funnel

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The original Shelf runs the inherited physical input handler at `1130:0ed6`. A compact creature playpen displayed the draggable Shelf but only sampled its flags. It also omitted ShelfLimbo, so a null holder could be mistaken for that missing sprite during the pickup check. The compact Shelf now accepts a press on its drag strip, and its Incubator slots and command buttons keep their presses. Grabbing the Shelf changes the hand and sends event 2. An ordinary release restores the hand and sends event 3, as in `1150:24d9`.

While the creature walks back, `10f0:164b` follows the current lip of the funnel. At the jump, `10d8:0bd3` starts action 790 and requests sound 43. Cue 2 sends the creature behind the lip. Once its top crosses below the Shelf's current top, its slot returns to the Incubator. Leaving the jump requests sound 38. A compact playpen can load the action and the animated Shelf without a Cat sound table. It now completes both transitions when that table is absent.

The authored scenario hatches Alder, selects the return response with a whistle and drags the Shelf under the approaching hatchling. It follows the jump through cue 2 and checks the hidden creature and returned Incubator slot. [Shelf input](../../../../web/oddballz/world.js) · [Return jump](../../../../web/oddballz/states.js) · [Authored regression](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)

A second authored scenario releases the Shelf with enough speed to exceed the native threshold of 50. It observes throw event 4, then lets the Shelf coast and takes Alder's egg from its new slot position on the following pointer sample.
