# A favorite Grub could miss its greeting

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

A creature already in favorite-Grub local 53 could skip its greeting while the target was visible at the Jar. The Grub's primary machine can reach state 2 and show it while its secondary behavior stays at state 1. [The greeting handler](../../../../web/oddballz/food-reaction-globals.js) had used the secondary state to decide whether to greet.

The native handler at `1178:1314` identifies a Grub by type at `133b`, resolves the target at `135b`, adds `+7f73` at `1362` and reads the resulting primary machine at `1377`. State 1 skips the greeting action and its random draw. A presented Grub passes this check and receives the creature's gaze and action 925.

Two [install-free checks](../../../../tests/oddballz/oddballz-food-reaction-globals.test.mjs) enter local 53 with an authored Grub. The presented case keeps the secondary behavior at state 1 and verifies both variations of action 925 and their exit transitions. The hidden case verifies the current script can finish without starting that action or consuming a draw.
