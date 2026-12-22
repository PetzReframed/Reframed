# Garments did not tip when the hand moved up or down

Pick up a hat and move it straight up. The hat used to follow the hand without tipping. It could swing sideways, but only the Rattle had a second swing in depth.

An [added garment](../../clothing.md#an-added-garment-in-the-hand) uses the original game's `ScriptSprite::UpdateSwing`. The [instruction checks](../../../../tests/babyz/test_installed_clothing.py) cover the two targets at `0x4dd310–0x4dd38c`. The hand's horizontal position drives roll. The vertical position drives tilt with a smaller step, set by the camera angle. The garment reverses the sign of both positions.

The [hand controls](../../../../web/babyz/intercom.mjs) now track both angles. A vertical move can change the tilt while the roll stays at zero, so the [renderer](../../../../web/babyz/live-models.mjs) draws that pose separately from the upright frame. [Movement tests](../../../../tests/babyz/rattle.test.mjs) cover both directions, the center grip, release and cancellation. A [drawing test](../../../../tests/babyz/clothing.test.mjs) checks the combined angles on a hat with parts at different depths.
