# Loose eggs retained a temporary pickup rectangle

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

An egg can use a temporary rectangle for a left press. The inherited physical handler at `1130:0ed6` reads that rectangle before the Egg handles the right button. Once a takeable Egg outside the Shelf and Limbo has handled both buttons, `1158:024a` clears all four rectangle words at `+7e4b..+7e51`, even on an update with neither button pressed.

The port kept the rectangle until the physics update. The next pointer dispatch could still use the old hit area if it ran before physics. The Egg now clears the same rectangle in place when its pointer handler finishes. An authored regression samples an idle pointer with the temporary rectangle away from the egg, then presses on the egg itself. [Egg input](../../../../web/oddballz/egg.js) · [Regression](../../../../tests/oddballz/oddballz-sprite-rectangle-owner.test.mjs)
