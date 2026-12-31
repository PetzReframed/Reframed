# The high chairs were fixed to the Kitchen

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The [Kitchen](../../kitchen.md#high-chairs) drew the first high chair into the room picture and gave neither chair a grab area. A baby could sit at a tray but the player could only move the baby and toys separately.

The [prepared room](../../../../tools/babyz/kitchen_browser.py) gives each chair its original resting, pickup and drop frames. Drag the top 40 pixels of either chair. The [controller](../../../../web/babyz/kitchen-fridge.mjs) moves both drawings of the tray, including an ongoing tap, and updates the [baby's seat](../../../../web/babyz/entry-playback.mjs) and all three tray places. The [room sort](../../../../web/babyz/draw-order.mjs) keeps the seated baby and tray items with the chair. A cancelled drag returns them together and resumes any interrupted fall.

The [installation comparison](../../../../tests/babyz/test_installed_feeding.py) checks the original grab rule, movement, filmstrips and sounds. The [chair controls](../../../../tests/babyz/kitchen-spoon.test.mjs) and [seating tests](../../../../tests/babyz/kitchen-feeding.test.mjs) cover both orientations, a baby still landing and a Spoon in hand. The [drawing tests](../../../../tests/babyz/draw-order.test.mjs) follow a loaded chair past a ball. The [camera tests](../../../../tests/babyz/babyz-camera.test.mjs) check the tray over the baby's belly with and without the room background.
