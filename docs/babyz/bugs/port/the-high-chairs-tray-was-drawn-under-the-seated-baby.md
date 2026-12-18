# The high chair's tray was drawn under the seated baby

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The Kitchen drew the high chair's tray as a layer below the baby, so a baby in the chair covered the whole tray. The original draws the tray in the middle of the seated baby's balls. This page gives the failure, its cause, the fix and the check that verifies it.

On the prepared Kitchen and in the house page's Kitchen, a baby seated in the high chair was drawn wholly in front of the tray. The baby's belly and legs covered the tray that should lie over them, and a Milk Bottle set on the tray appeared to float in front of the baby.

**Cause.** The page drew the tray among the room's layers and the baby as one layer above them all. In the original the baby draws the tray of the chair that holds it. `Sprite_HighChair_X1::MoveAlpoInside` stores ball 4, the belly, and the chair in the ball state that the baby is drawn from (VA `0x62d0ad–0x62d0d4`). `XBallz::DisplayBallzFrame` draws the chair's tray after that ball and its faces and before the lines that go after the ball (`0x48dbf4–0x48dc37`). The chair's own `Draw` leaves the tray out when it drew a baby, and it draws the toys on the tray last (`0x62e50c–0x62e5b6`). [High chairs](../../kitchen.md#high-chairs) gives the whole order and how the chair's field is cleared.

**Fix.** The pages draw the tray again after a baby that the chair holds, and then again the part of the baby that the original draws after the tray.

- Every frame of the baby's high chair groups ends with what it draws after the belly ball and its faces, in a group of its own. The shared [room shapes](../../../../tools/babyz/pose_lines.py) make the group for a prepared frame, for the ball that the [pose view](../../../../tools/babyz/pose_preview.py) names. [`ball-model-drawing.mjs`](../../../../web/babyz/ball-model-drawing.mjs) marks the same part of a frame drawn in the browser, and [`live-models.mjs`](../../../../web/babyz/live-models.mjs) writes it as the same group.
- The [Kitchen page](../../../../tools/babyz/kitchen_browser.py) defines the tray's twelve frames once and draws them below the baby's layer, where an empty chair shows them.
- While the baby drops into the chair or sits in it, the [playback](../../../../web/babyz/entry-playback.mjs) draws the tray's frames again after the baby and the shown frame's group again after the tray.

The whole baby, the tray and that part of the baby, drawn in this order, hold the pixels of the original's order. [The prepared Kitchen](../../kitchen.md#the-prepared-kitchen) describes the design, what it costs and where the page still differs.

**Check.** The authored checks build their own pictures and elements.

- [The inventory tests](../../../../tests/babyz/test_nursery_inventory.py) draw a prepared picture with the group. The group only wraps the picture's last primitives, and the whole picture, a stand-in for the tray and the group, painted in that order, equal the primitives painted in the original's order.
- [`test_live_models.py`](../../../../tests/babyz/test_live_models.py) compares the part that the live drawing marks with the group of the same prepared chair frame, unturned and at the chair's turn. The [authored Kitchen test](../../../../tests/babyz/test_kitchen_scene.py) reads the tray's group and its drawing below the baby from the Kitchen page.
- [`baby-drawing.test.mjs`](../../../../tests/babyz/baby-drawing.test.mjs) checks which pixels and irises the live drawing counts as drawn after a ball. [`live-models.test.mjs`](../../../../tests/babyz/live-models.test.mjs) checks the group's markup and that only a chair frame gets one. [`kitchen-feeding.test.mjs`](../../../../tests/babyz/kitchen-feeding.test.mjs) follows the playback's two drawings through a drop into the chair, the seat and the lift.

Run them with `python -m unittest tests.babyz.test_nursery_inventory tests.babyz.test_live_models tests.babyz.test_kitchen_scene` and `node --test tests/babyz/baby-drawing.test.mjs tests/babyz/live-models.test.mjs tests/babyz/kitchen-feeding.test.mjs`.

With `BABYZ_GAME_DIR` set, [`test_installed_feeding.py`](../../../../tests/babyz/test_installed_feeding.py) decodes the instructions cited here and under [High chairs](../../kitchen.md#high-chairs). [`test_installed_live_baby.py`](../../../../tests/babyz/test_installed_live_baby.py) draws every chair frame of the installation's baby live and compares its part with the group of the prepared frame. Run them with `python -m unittest tests.babyz.test_installed_feeding tests.babyz.test_installed_live_baby`.

**Limits.** The order rests on the code. No picture of the running original's seated baby was compared, and the [authored browser check](../../../../tests/babyz/check_browser_authored_nursery.py) does not cover the order, because its Kitchen has no tray frames. Each of the two parts carries the [outline around the baby](../../live-drawing.md#the-outline-around-the-baby) that the original copies it with. A baby that the hand lifts out of the chair keeps both outlines, where the original copies such a frame whole.
