# The Milk Bottle could not travel

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../feeding.md#bugs)

Dropping a Milk Bottle into a Toy Chest with space left it on the floor. This limited bottle feeding to rooms that already had bottles.

## Cause and fix

The [chest](../../../../tools/babyz/chest.py) had no storage picture for the Milk Bottle. The [bottle controls](../../../../web/babyz/milk-bottle.mjs) handled feeding, shelves and the tray separately from other toys and never asked the chest to take a bottle.

The chest now accepts the bottle's drawn centre on a gentle drop. Taking it out moves the same layer to the new room. The [placement rules](../../feeding.md#taking-milk-to-another-room) keep a travelling bottle in one inventory. If two records claim the same chest slot, one bottle returns to the floor. The Kitchen finishes loading its other items before it saves the correction.

## Checks

The [installation comparison](../../../../tests/babyz/test_installed_chest.py) checks the original constructor, chest flag and storage picture. The [generated rooms](../../../../tests/babyz/kitchen-spoon.test.mjs) cover cancellation, mouth alignment with the Kitchen hidden, cleanup, heat, full and conflicting slots, and a Nursery bottle joining the Kitchen shelf or tray. The [backup check](../../../../tests/babyz/babyz-backup.test.mjs) restores both rooms' records. These are component checks. They do not compare live feeding with a running original.
