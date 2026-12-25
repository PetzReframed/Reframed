# A crawling baby could pass through loose food and utensils

Put a Spoon, Milk Bottle or jar where a crawling baby's hands will reach it. The collision check used to see only the movable toys drawn by the ordinary toy layer. The kitchen and record layers were separate, and a lift could shift the check to the wrong update.

[Playback](../../../../web/babyz/entry-playback.mjs) now checks every fourth house update (`0x5594d1`). It takes the room's toys in drawing order, including loose records and feeding items. A pillow or the Floor Piano narrows the contact area for later toys. A toy already on a tray, in the hand or held by a baby stays out of the check.

A loose Record allows a use check but stays in place (`0x63ad87`). The Record Player stops a crawling hand (`0x638ccc`). The [kitchen](../../../../web/babyz/kitchen-fridge.mjs) moves a loose utensil on contact. The speed of a nudge cannot trigger its fast impact sound. A jar or food bowl can also play its used animation on the separate 80 percent draw.

[Original flags](../../../../tests/babyz/test_installed_tickling.py), [contact order](../../../../tests/babyz/idle-goal.test.mjs), [jar motion](../../../../tests/babyz/kitchen-fridge.test.mjs) and [utensil velocity](../../../../tests/babyz/kitchen-spoon.test.mjs) are checked separately.
