# Phones could miss a lift or a replay

A primary press on a baby can take off a garment in the Clothes Closet or support a baby trying to stand. A mouse user can press the other button to lift the baby. A phone had no way to ask for that lift, or to restart a song without picking up the record.

The [toolbar](../../../../web/babyz/house-travel.mjs) offers **Right tap** on touch screens. It marks one touch before the room checks which baby is in front. [Pickup](../../../../web/babyz/entry-playback.mjs) keeps the same finger for the drag. The [Record Player](../../../../web/babyz/records.mjs) uses the same action as a secondary mouse press. A [picture frame](../../../../tools/babyz/picture_frame.mjs) opens the picture picker on release. This also works for copies from the chest. Canceling a touch leaves the frame alone. Ordinary taps still act immediately.

The [toolbar checks](../../../../tests/babyz/house-travel.test.mjs) cover cancellation and extra fingers. The [Clothes Closet](../../../../tests/babyz/nursery-crib.test.mjs), [picture frames](../../../../tests/babyz/nursery-picture-frame.test.mjs), [standing practice](../../../../tests/babyz/idle-goal.test.mjs) and [record tests](../../../../tests/babyz/records.test.mjs) check what a tap does in the room.
