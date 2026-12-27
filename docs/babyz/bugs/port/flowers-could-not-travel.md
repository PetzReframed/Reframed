# Flowers could not travel in the Toy Chest

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Dropping [Flowers](../../toys.md#the-flowers-and-the-butterflies) from the Attic closet into an open [Toy Chest](../../rooms.md#the-travelling-toy-chest) left the bowl in the room even with a free slot.

## Cause and fix

The [house preparer](../../../../tools/babyz/chest.py) skipped the bowl when it built the storage pictures. The [hand](../../../../web/babyz/intercom.mjs) uses these pictures to identify toys that can travel. The original bowl inherits the chest flag from `Sprite_Bowl` and has its own `BOWL_F1_AWAY` filmstrip. The house now uses its first `AwayA` frame.

A [butterfly](../../../../web/babyz/butterflies.mjs) can keep a reference to a toy while the room is hidden. Returning to the room after unpacking the toy elsewhere could make the butterfly fly toward coordinates from a different room. It now checks that the toy still belongs to its room before aiming for it.

## Checks

The [generated Attic](../../../../tests/babyz/test_room_toys.py) gives the bowl a storage picture distinct from its full-size frames. The [installation comparison](../../../../tests/babyz/test_installed_chest.py) checks the constructor, chest flag and picture dimensions. The [travel check](../../../../tests/babyz/flowers.test.mjs) follows a closet copy to the Back Yard and reloads it there. The [butterfly check](../../../../tests/babyz/butterflies.test.mjs) moves the target to another room between updates.
