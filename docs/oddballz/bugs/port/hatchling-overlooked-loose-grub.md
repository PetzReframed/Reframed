# A hatchling could overlook a loose Grub

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

After an Oddball reacts to a loose Grub, the food poll skips further reactions while the word at Cat offset `+917f` is set. The playpen reuses the Cat when the next egg hatches. Its initializer carried this word over, so an emerging creature could pass over the Grub until a later activity change cleared it.

The original hatch initializer at `10c0:1a22` clears `+917f` alongside the food and navigation targets. The ordinary food selector at `10e0:1edc` consults it after checking visible eyes, favorite Grubs and food held in the hand. The port now clears the word on each creature load. The regression keeps the same loose Grub in place and checks that the second egg's selector returns it during the exposed part of the hatch action. [Hatch initialization](../../../../web/oddballz/world.js) · [Food selector](../../../../web/oddballz/food-targets.js) · [Regression](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs)
