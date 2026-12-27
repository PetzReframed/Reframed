# Saved colors disappeared on import

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The original game keeps changes to a baby's colors in a separate record. Loading only the cached description could leave a baby with the original colors even when the file carried changes to the eyelids, body or painted details.

The [layout reader](../../../../web/babyz/save-layout.mjs) checks the complete save and both appearance caches. It interprets the [color flags and lists](../../save-layout.md#saved-colors) only for the first baby. The [live model](../../../../web/babyz/live-models.mjs) uses each marked fill, drops the ordinary texture there and updates the eyelid colors and connecting lines. It leaves other babies and the source file untouched.

The lower and side lids could also have the wrong color when a saved face used a different head ball. `DrawEyeball` looks up the first entry in `[Key Balls]` and uses that ball's fill after color changes. The [live model](../../../../web/babyz/live-models.mjs) applies that choice to the lids alone. The [original drawing comparison](../../../../tests/babyz/check_original_eyes.py) checks the palette index at each lid along with its placement. A retake made before this change can still reopen if its pixels match the earlier rendering exactly.

[Generated saves](../../../../tests/babyz/house-appearance.test.mjs) exercise inactive flags, the older format, changed and unchanged balls, paint groups and invalid indices. The [original transfer check](../../../../tests/babyz/check_original_transfer.py) runs the original color routine on a generated change after loading it. It checks the two ball values, the upper eyelid and the last paint group. It does not run the complete original display.
