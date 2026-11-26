# The Cat could miss its favorite Grub at the Jar

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

A favorite Grub becomes visible at the Jar in primary state 2 while its secondary behavior remains in state 1. [The food poll](../../../../web/oddballz/food-targets.js) could miss that presentation and skip the creature's approach.

The native poll at `10e0:1edc` reads the five primary machines at `+7f73`. The two eye reads are at `1f62` and `1fa2`. When both eyes are home, the three Grub reads follow at `200e`, `204e` and `208e`. A favorite Grub with a primary state other than 1 can lead to global state 14. The same state read gives a detached eye priority over the Grubs.

An [install-free check](../../../../tests/oddballz/oddballz-food-owner.test.mjs) runs the Grub's presentation and retreat. It observes the poll selecting global state 14 while the Grub is visible and leaving it alone after it hides. The [selector checks](../../../../tests/oddballz/oddballz-brain-selection.test.mjs) cover eye priority, held Grub priority and the local 99 exception. In [stock playpen checks](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs), Dynaroo eats a released Grub, Honker follows the second held Grub on both playing routes, and Zott recovers a loose eye.
