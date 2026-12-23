# An empty room could turn a baby around

A baby faces sideways in one room. Another room still points to the same frame with the baby facing forward. After a meal changed the baby's size, both rooms repainted the shared drawing. The last room could change the visible baby's turn and where a click landed. Returning to the first room sometimes kept the wrong pose.

The [live renderer](../../../../web/babyz/live-models.mjs) follows the current room for appearance changes and queued drawing updates. A room taking over a drawing invalidates the previous room's copy of its pose. A hidden baby can still request an explicit frame for arrival measurements or a crib stay.

A script that moved just the irises also used to wait for the next eyelid tick. The renderer now checks the two eyes even when it reuses the body. [Closing both eyes](../../../../web/babyz/eyes.mjs) changes only the two closure channels, as in `EyesClosed` (VA `0x4dbd2a`). The two lid angles can keep moving in opposite directions.

## Checks

The [drawing cases](../../../../tests/babyz/live-models.test.mjs) compare the generated shapes and hit areas across a change in weight, a late update from the previous room and two switches before reveal. A second check follows both iris positions on a still frame, including the number of writes on a repeat. The [eyelid cases](../../../../tests/babyz/eyes.test.mjs) compare immediate and gradual closure to two uninterrupted angle movements. The [installation check](../../../../tests/babyz/test_installed_eyelids.py) reads the original expression targets.
