# Medicine Bottle travel

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The [Toy Chest](../../rooms.md#the-travelling-toy-chest) would leave a [Medicine Bottle](../../toys.md#the-medicine-bottle) in the room even with a slot free.

## Cause and fix

The [house preparer](../../../../tools/babyz/chest.py) skipped the bottle's storage picture. The [hand](../../../../web/babyz/intercom.mjs) also mistook the Clothes Closet's original models for copies because their room prefix contains `-closet-`. It now recognises a copy by the numbered suffix.

A bottle still needs its cabinet's dropper model and recordings after the chest moves it to a different room. The hand brings a fresh dropper into the bottle's current room. Returning it there puts the cap back on. A loose dropper has no chest slot or saved position. Reloading restores the bottle with its cap on.

## Checks

The [installation comparison](../../../../tests/babyz/test_installed_chest.py) checks the bottle's chest picture and flag and the dropper's chest and save flags. The [generated cabinet](../../../../tests/babyz/medicine-cabinet.test.mjs) covers reloading a stored bottle, cancelling a pickup, unpacking it in the Back Yard and reloading it on the floor. It checks that the hand can give a dose, return the dropper and draw another without repeating the sound.
