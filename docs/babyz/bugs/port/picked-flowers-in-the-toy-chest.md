# Picked flowers stayed in the Back Yard

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The [Toy Chest](../../rooms.md#the-travelling-toy-chest) could carry a seed box to the Back Yard. Picking a flower and dropping it into a free slot left the flower on the ground. A flower also lacked a place on a high chair tray or in a crib.

## Cause and fix

A seed and its flower share a sprite. A loose seed starts with its chest flag clear. Sprouting sets the chest and basket flags. The hand can take the plant when it blooms. Picking it clears the live flag and keeps both storage flags. See [growing and picking flowers](../../toys.md#the-seed-boxes-and-their-seeds).

The [house preparer](../../../../tools/babyz/chest.py) now gives each flower its own storage picture. The [hand](../../../../web/babyz/intercom.mjs) checks the plant's phase before offering it to the chest, tray or crib. The house keeps a picked flower in that phase across reloads, including while it travels.

## Checks

The [garden tests](../../../../tests/babyz/garden.test.mjs) take a seed box out to the yard, grow and pick a rose, reload the chest and unpack the flower indoors. They also check placement and sound on a tray, placement in the crib, and refusal of loose seeds. The [generated pictures](../../../../tests/babyz/test_room_toys.py) use separate strips for each box and flower. The [installation comparison](../../../../tests/babyz/test_installed_chest.py) checks the original flags, dispatch table and pictures.
