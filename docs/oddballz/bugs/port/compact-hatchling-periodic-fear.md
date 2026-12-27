# Compact hatchlings skipped the periodic fear reaction

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The Cat’s periodic update at `10e0:0fb9` maintains Snow’s counter and runs the creature calendar. In the calendar, fear above 90 can post event 170. Lips’s retail Brain can choose response 100, which forms an egg around the creature on the floor. The compact playpen previously disabled the entire periodic update when its bundle omitted Snow, even when the creature’s Brain and calendar were present.

Compact hatchlings now run the countdown. The light-dependent calendar column follows the playpen’s light state when no physical Light Switch is registered. The authored replay opens a saved high-fear visit and supplies the event 170 to response 100 choice. It follows the reaction into the floor egg, throws the egg with the right button, catches it while sliding and returns it to the Incubator. [Periodic controller](../../../../web/oddballz/cat-periodic.js) · [Authored replay](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)

The bounded fear replay passed alongside seven authored whistle and petting regressions.
