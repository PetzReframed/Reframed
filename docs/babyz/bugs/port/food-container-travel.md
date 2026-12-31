# Food containers stayed in the Kitchen

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../feeding.md#bugs)

A Spoon could travel with a serving, but after the first bite there was nowhere to refill it outside the Kitchen. Dropping the jar or bowl over an empty Toy Chest slot left it on the floor.

## Cause and fix

The [chest](../../../../tools/babyz/chest.py) lacked the six storage pictures. The [food controls](../../../../web/babyz/kitchen-fridge.mjs) handled shelves and trays in the Kitchen and used that room's coordinates for every pickup.

[Travelling food](../../feeding.md#taking-jars-and-bowls-to-another-room) now moves with its drawing and timer. Taking a container from the chest puts it in the current room. The hand and the Spoon use that room's coordinates. A serving scooped by a baby appears there too. Cancelling the pickup returns the container to its slot. Restoring a second container to an occupied slot leaves it on the floor and saves its corrected place.

## Checks

The [installation checks](../../../../tests/babyz/test_installed_chest.py) compare the original chest flag, capacity and stored pictures. The [generated Kitchen](../../../../tests/babyz/test_kitchen_scene.py) includes a jar with a storage picture. The [room tests](../../../../tests/babyz/kitchen-spoon.test.mjs) cover refilling a Spoon, a baby scooping a portion, taking another jar while the first is away, cancellation, cleanup, full and conflicting slots and reloads. These checks exercise components. They do not compare a live feeding session with the running original.
