# Swallowed Gravitron play blocked coat strokes

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The original lets the player stroke a creature's exposed coat while it plays with a swallowed Gravitron. The port skipped global state 33 in its coat-input gate, so a free hand could touch the coat without starting petting.

The active Cat update at `10c0:2ddc` admits this activity to `+208`. The coat receiver at `10e0:0000` checks the posed ball and requires that the player is holding nothing. The global handler at `1138:0052` and the grooming local at `1138:0bd1` leave without ejecting the Gravitron. The physical toy remains hidden and owned by the creature.

An install-free regression samples ordinary left-button presses over a posed ball during local 89. It checks the occupied-hand veto, the transition into petting once the hand is free, and continued ownership of the swallowed toy. [Coat receiver](../../../../web/oddballz/cat-petting-input.js) · [Regression](../../../../tests/oddballz/oddballz-petting-input.test.mjs)
