# Lifting the baby lost a bite

A baby lifted while chewing stopped eating. The spoonful or treat was already gone, but the baby received no meal.

[Entry playback](../../../../web/babyz/entry-playback.mjs) kept the chew count, flavor and layered animation with the chair. Picking the baby up discarded them and closed its mouth. The original calls `HandleVocalization` before the state update (`0x5880d4`, `0x5881df`). The [swallow](../../feeding.md#spoon-and-hand-feeding) depends on the baby's remaining chews and free animation layer (`0x4340a4–0x43416f`).

The baby now keeps the bite and its animation through pickup and landing. A stationary pose continues the chewing and swallow sounds until the last frame. Only the swallow sends the meal.

The [Kitchen tests](../../../../tests/babyz/kitchen-spoon.test.mjs) use authored frames to check a cracker swallowed after landing and a spoonful swallowed during a reduced-motion hold. The [face tests](../../../../tests/babyz/face-layers.test.mjs) check the chew at pickup and the return to the resting mouth on swallowing. These are component checks.
