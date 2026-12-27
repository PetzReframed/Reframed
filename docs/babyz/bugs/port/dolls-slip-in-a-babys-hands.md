# Dolls slipped in a baby's hands

A baby could take the Panda Bear, either rag doll, the Clown Doll or the Teddy Bear. When the baby turned or the doll changed pose, the doll slid across the hand. The page kept the middle of the drawing on the hand and the doll kept facing the same way.

## Cause

The original starts with the middle of the drawing when the attachment index is −1. It then calls `ToySprite3D::AlignToChrz` at `0x588394`. The [doll branch](../../toys.md#reaching-for-the-toy) sets the target angles and places a hidden grip on the baby's hand. The page stopped at the initial placement.

## Fix

The [live renderer](../../../../web/babyz/live-models.mjs) reports ball 18 on each pose, including the transitions into and out of the baby's arms. The [baby](../../../../web/babyz/entry-playback.mjs) sends the hand position, turn and roll to the [toy](../../../../web/babyz/intercom.mjs). A change to either pose updates the attachment. A player taking the doll back still holds ball 6.

## Checks

- The [model check](../../../../tests/babyz/live-models.test.mjs) projects the hidden point without making it visible. The [doll check](../../../../tests/babyz/doll.test.mjs) moves the grip as the doll turns. The [baby checks](../../../../tests/babyz/idle-goal.test.mjs) follow the hand through pickup and crawling.
- The installation comparisons check [the update call and doll fields](../../../../tests/babyz/test_installed_event_search.py) and [the five grips and the larger bear](../../../../tests/babyz/test_installed_doll_drawing.py). The Big Teddy Bear stays too large for a baby to pick up.
