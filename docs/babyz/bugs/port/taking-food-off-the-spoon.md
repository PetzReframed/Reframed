# Taking food off the Spoon

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../feeding.md#bugs)

Clicking the food on a full Spoon picked up the whole toy. There was no way to feed a loose serving by hand or move it between Spoons.

## Cause and fix

The input rectangle treated every part of the Spoon as one grip. [Picking the food](../../feeding.md#taking-food-off-the-spoon) now tests the foremost ball at the click and creates one serving when the player hits the food. The same serving can be eaten, transferred, dropped or returned. Releasing it before a bite ends the offer, including when a baby in the high chair has already opened its mouth.

## Checks

The [Spoon tests](../../../../tests/babyz/kitchen-spoon.test.mjs) cover the hit boundary, tray placement, cancellation, feeding in a chair, transfers, a full target, a splat and scooping. The [floor tests](../../../../tests/babyz/idle-goal.test.mjs) check a hand-fed bite and its flavor. The [installed feeding comparison](../../../../tests/babyz/test_installed_feeding.py) checks the original hit, transfer and drop instructions. The [stock Spoon comparison](../../../../tests/babyz/test_installed_spoon.py) checks that the serving has a visible hit inside the resting Spoon's rectangle. These checks do not compare a live session with the original game.
