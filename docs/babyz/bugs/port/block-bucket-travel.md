# Block Bucket travel

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The [Toy Chest](../../rooms.md#the-travelling-toy-chest) would leave the [Block Bucket](../../toys.md#the-block-bucket) and loose blocks in the Playroom even with a free slot.

## Cause and fix

The [house preparer](../../../../tools/babyz/chest.py) skipped the bucket's storage picture. The [hand](../../../../web/babyz/intercom.mjs) used the presence of a storage picture to decide what could travel. A loose block can go into the chest even though its module supplies no separate picture. The chest now shows that block's own face.

Towers belong to individual rooms. The [block rules](../../../../web/babyz/blocks.mjs) register a block with its new room when it leaves the chest. Both the player and a baby can take a new block from a moved bucket. A gentle release over the bucket returns the block there.

## Checks

The [installation comparison](../../../../tests/babyz/test_installed_chest.py) reads the two chest flags, their getters and the original picture data. The [generated rooms](../../../../tests/babyz/blocks.test.mjs) cover a baby's reach and a player's pickup in a Back Yard with no block models, returning a block before and after reload, moving an individual block to a new tower, cancelling a pickup and knocking the tower over from the destination room.
