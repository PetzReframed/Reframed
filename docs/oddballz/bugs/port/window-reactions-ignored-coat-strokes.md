# Window reactions ignored coat strokes

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The player can stroke a creature while it looks around or starts walking in response to a window event. The port's list of activities that accepted petting omitted global state 20, so the creature ignored the stroke until the reaction ended.

The Cat update at `10c0:2ddc` can call the coat receiver `10e0:0000` during this activity. A free hand touching exposed coat enters petting. The window state's handler at `10e8:1b00` runs on entry and its current local handles any exit work.

The stock regression hatches Quadrapus, selects its original event-20 response and presses an exposed coat ball through stage pointer input. It checks the transition from the window reaction into petting and releases the pointer. [Coat receiver](../../../../web/oddballz/cat-petting-input.js) · [Stock stage regression](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs)
