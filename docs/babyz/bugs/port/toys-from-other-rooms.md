# Saved rooms lost toys brought in from elsewhere

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A Train and Plane saved in the Nursery could disappear when preparing the room again. A Cookie Jar saved in the Playroom or on a Kitchen floor without a Food Closet could disappear too.

## Cause and fix

The original host reads the module path from each record and sends its class number to DLLNew at executable VA 0x5e5276. The prepared rooms filtered the records by their own first visits and closets. A room could already carry a toy in the travelling chest but fail to restore that toy from the floor.

The [Nursery](../../../../tools/babyz/nursery_browser.py), [Kitchen](../../../../tools/babyz/kitchen_browser.py) and [other rooms](../../../../tools/babyz/room_browser.py) share the modules supported by the movable toy renderer. The floor gets the saved copies. Containers get clean models for what the hand takes from them. A saved jar can give out cookies without adding the jar to a closet.

This covers default classes of the supported carried toys. It does not restore every class in a module, reconstruct loose seeds or blocks from original saves, or write an original room file. The Kitchen still loads meals, bottles and spoons separately.

## Checks

The [Nursery test](../../../../tests/babyz/test_nursery_inventory.py) includes repeated IDs, equal depths and a missing module. The [Kitchen](../../../../tests/babyz/test_kitchen_scene.py) and [Playroom](../../../../tests/babyz/test_room_toys.py) tests use a generated Cookie Jar with its own sounds. A [rebuilt Nursery comparison](../../../../tests/babyz/test_installed_nursery_props.py) combines two frames, a car and four containers in a generated room record.
