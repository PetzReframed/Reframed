# The microwave refused crackers and cookies

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../kitchen.md#bugs)

Take a [cracker or cookie](../../toys.md#the-cracker-box-and-the-cookie-jar) to the open microwave. It used to fall past the opening. The microwave only took foods with a separate picture for storage.

## Cause and fix

The [microwave](../../kitchen.md#microwave) tests the centre of the snack against its opening. Crackers and cookies pass its type and food checks. Their ordinary filmstrip supplies the picture for the oven. The [Kitchen](../../../../web/babyz/kitchen-fridge.mjs) now takes the first `DroppedA` frame of that snack and centres it with its bottom 15 pixels above the bottom of the appliance. The same rectangle lets the hand take it back.

The [toy controls](../../../../web/babyz/intercom.mjs) keep that copy in the oven until pickup. Cancelling the drag puts it back. Steam follows a warm snack. A reload keeps the snack and clears the heat, as it does for a Milk Bottle. If another food already occupies the place on reload, the snack stays in the room.

## Checks

The [control tests](../../../../tests/babyz/kitchen-spoon.test.mjs) check draw point, release speed, pickup edges, steam, a cancelled pickup, eating, cleanup, a return visit and a move to the high chair tray. The [original comparison](../../../../tests/babyz/test_installed_kitchen.py) checks the microwave branches, the toy type and edible value, and the first frame of each of the five snacks.
