# Seeds and snacks in other boxes

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A player could return seeds to seed boxes and snacks to treat boxes. Putting either in the other kind left the item on the ground.

## Cause and fix

The [hand](../../../../web/babyz/intercom.mjs) used the type that a box deletes to decide which toys it accepts. The [original routines](../../toys.md#the-treat-boxes-on-the-pages) accept both kinds. The other kind stays in the box above its normal supply. A press retrieves the same item without a refill sound. Cancelling a pickup puts it back. Returning the box to the closet or cleaning it up discards any remaining items with the box, following `Host::~Host` (VA `0x5e31c0`).

The port keeps the items through reloads. Each stored copy's toy record adds a `box` array containing the box's original room, its record name and the item's position inside. The house attaches the copies after all rooms have restored their toys. A missing box leaves the item loose at its saved position. Older records without this field still load. The original game's file persistence for these items is unverified.

## Checks

The [installation comparison](../../../../tests/babyz/test_installed_garden.py) checks both flags on all eight seed and snack classes and the instructions for accepting, discarding and retrieving items. The [garden tests](../../../../tests/babyz/garden.test.mjs) cover both directions, several seeds, a closed lid, cancellation, dormant growth, a fresh visit, moving a packed box in the Toy Chest, an absent box and cleanup.
