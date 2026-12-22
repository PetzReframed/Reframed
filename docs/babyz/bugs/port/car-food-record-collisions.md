# The Red Toy Car passed through a Spoon, meals and records

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../toys.md#bugs)

Drive a [Red Toy Car](../../toys.md#the-red-toy-car) into a loose Spoon. It could pass straight through without a crash or a push. A jar, a bowl, a record or the Record Player could also let a push reach a toy behind it.

## Cause and fix

The [driver](../../../../web/babyz/toy-car.mjs) takes the first sprite its crash rectangle overlaps in drawing order. The Kitchen and record cabinet already supplied targets for the Watering Can. They did not answer the car.

The [Kitchen](../../../../web/babyz/spoon.mjs) now checks the current Spoon pose and the visible frame of each food container. A loose Spoon takes the push in addition to any motion it already has. A tray Spoon sounds and stays on the tray. A held Spoon stays in the hand. The jars and bowls are too large for a push, as are [records and the player](../../../../web/babyz/records.mjs).

The car checks the player, the exposed needle and the mounted record as well as loose records. The record cabinet's unnumbered drawing layer comes before the numbered toy layers. A record stored in the cabinet or chest stays out of the check.

## Checks

The [Kitchen tests](../../../../tests/babyz/kitchen-spoon.test.mjs) cover a tray Spoon, a moving Spoon with a serving, a turned Spoon, a jar and a trip to another room. The [record tests](../../../../tests/babyz/records.test.mjs) check the needle, the mounted and loose discs, the edge of the deck and storage. The [driver tests](../../../../tests/babyz/toy-car.test.mjs) check which overlapping toy takes the impact. The [installation comparison](../../../../tests/babyz/test_installed_toy_car.py) checks the size instructions, the Spoon's inherited routines and the player's host. The order of simultaneous contacts in a running original game remains unverified.
