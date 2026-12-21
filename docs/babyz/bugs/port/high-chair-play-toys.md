# Play toys fell through the high chair tray

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A Rubber Ducky brought to the [Kitchen](../../kitchen.md#high-chairs) in the chest fell to the floor even over an empty tray. The [movable toy code](../../../../web/babyz/intercom.mjs) asked the chair about snacks and cleaning supplies alone. The original chair checks the toy's `GetBaskable` flag (`0x62cfc8`). A baby checks size separately when [reaching for a toy](../../feeding.md#reaching-for-the-tray).

The chair now checks the play toys whose [constructors and modules set the flag](../../../../tests/babyz/test_installed_feeding.py). Each tray place holds one item. As a toy changes pose, its bottom stays on that place. A ball finishes its drop animation even without a roll across the floor. The port parks a Red Toy Car on the tray and keeps a block there out of floor stacks. How the original handles steering or stacking on a tray is unconfirmed.

The [tray tests](../../../../tests/babyz/kitchen-spoon.test.mjs) carry the duck from the Clothes Closet, free its place for a jar when the baby takes it, restore the returned duck after a reload and take it back to the other room. They also check the reversed chair, a turning Rattle, doll poses and steering. The [seated baby tests](../../../../tests/babyz/kitchen-feeding.test.mjs) check the size limit and return action.
