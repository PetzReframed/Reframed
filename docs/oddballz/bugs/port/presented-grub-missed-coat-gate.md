# A presented Jar Grub could fail to delay coat input

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

When a creature targeted a Jar Grub, a player could stroke the coat while another Grub was still visible at the Jar. The visible Grub could have primary state 2 while its secondary behavior remained in state 1. [The Cat update](../../../../web/oddballz/states.js) had treated the secondary state as proof that the Grub was hidden.

The native Cat update first checks for target types 9–11 at `10c0:2ddc`. With any of those targets and outside local 99, it reads each Grub's primary machine at `+7f73` through the calls at `10c0:2e0c`, `2e42` and `2e78`. All three must have primary state 1 to reach the hand-motion sampler and coat receiver. Local 99 and other target types bypass those Grub reads.

An [authored input check](../../../../tests/oddballz/oddballz-petting-input.test.mjs) supplies a chewing Cat and a different Grub still presenting at the Jar. A real pointer press leaves the Cat chewing and skips a hand-motion sample. Another press after all three Grubs hide reaches petting and samples motion. A [stock Dynaroo check](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs) independently verifies the player can stroke exposed coat after Dynaroo has swallowed the released Grub and the others are hidden.
