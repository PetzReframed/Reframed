# Babies reached past an offered toy

A baby could watch a moving toy and keep reaching toward an empty spot.
State 40 played the reach frames without aiming the right arm, so the hand
used for the grab stayed at the position in each recorded frame.

The [live drawing](../../live-drawing.md#reaching-for-a-toy) now aims the arm
from the shoulder and turns the torso separately. The hand, sleeve and grip
use the same turns. Contact still requires the hand inside the toy's rectangle
after at least six updates in the reach state.

The [instruction comparison](../../../../tests/babyz/test_installed_event_search.py)
checks the arm areas, rates, offsets and resets. The [stock form comparison](../../../../tests/babyz/test_installed_sickness.py)
checks the shoulder and grip points. The [offer](../../../../tests/babyz/toy-offer.test.mjs),
[motion](../../../../tests/babyz/look.test.mjs) and [drawing](../../../../tests/babyz/live-models.test.mjs)
tests cover a moving toy, release, grip placement, sleeve textures and hit areas.
