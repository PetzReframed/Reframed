# A Spoon or Medicine Dropper stopped turning in an empty room

[Documentation](../../../README.md) · [Babyz](../../README.md) · [Feeding](../../feeding.md)

Leave a baby in the Nursery crib and take the Spoon to a bowl in the Kitchen. The drawing used to turn only on a baby's feeding update, so a room without a baby had nothing to move it. The Medicine Dropper had the same problem at its bottle.

The [Spoon](../../../../web/babyz/spoon.mjs) and [Dropper](../../../../web/babyz/intercom.mjs) now ask for a container on their own updates when held. The [room](../../../../web/babyz/entry-playback.mjs) lets the nearest eligible baby handle the turn when one is available. Otherwise it compares visible containers and keeps the angles for this grip.

The [Spoon](../../../../tests/babyz/kitchen-spoon.test.mjs) and [medicine cabinet](../../../../tests/babyz/medicine-cabinet.test.mjs) tests cover aiming with and without a baby, hidden containers, cancellation and picking the tool up again. The original searches are described in the [feeding](../../../../tests/babyz/test_installed_feeding.py) and [Dropper](../../../../tests/babyz/test_installed_medicine_cabinet.py) checks.
