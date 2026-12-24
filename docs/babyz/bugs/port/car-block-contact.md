# A car could pass through the edge of a block tower

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../toys.md#bugs)

Drive a [Red Toy Car](../../toys.md#the-red-toy-car) close enough for its edge to touch the base of a tower. The tower could stand even when the car overlapped it.

## Cause and fix

The [driver](../../../../web/babyz/toy-car.mjs) tests an inset rectangle for a crash. [Blocks](../../../../web/babyz/blocks.mjs) also check the whole car, but only a thrown or falling toy was sending that check. A car moving under its own power could miss the base.

The [car's physics step](../../../../web/babyz/intercom.mjs) now supplies its full rectangle once per eligible update in rooms with a stack. The block gets 50 to 74 percent of the car's reported speed of 10 along the physics angle. The separate crash test still uses the engine speed and steering direction.

## Checks

The [block tests](../../../../tests/babyz/blocks.test.mjs) drive past a tower, check the boundary and distinguish a free car from one held or falling. The [car tests](../../../../tests/babyz/toy-car.test.mjs) follow a roll, travel in the chest and release in a different room. The [installation comparison](../../../../tests/babyz/test_installed_toy_car.py) checks the original block instructions and the car's methods. The exact order of overlapping contacts in a running original game remains unverified.
