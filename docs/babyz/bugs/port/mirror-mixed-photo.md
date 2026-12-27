# A baby disappeared from the mirror in photos

Take a group photo with the background in the Clothes Closet. Include
the glass and a baby holding a toy in the [reflected strip](../../rooms.md#the-mirror-on-the-pages).
The photo could show the toy floating in the glass, and the reflection
of the baby could stay missing after the baby let go.

The original camera copies the visible rectangle with the background
on (`XStage::DrawPicture`, `0x4f66fb–0x4f6802`). The [house camera](../../../../web/babyz/camera.mjs)
recreates it from the room's drawings. The mirror refers to the baby's
whole drawing, including the toy picture and the hand in front of it.
The camera used to skip shapes inside a reference containing a picture.
Letting go hid the picture but kept the reference for the next hold.

The [photo plan](../../../../web/babyz/camera-plan.mjs) keeps the reference
path for each group of shapes. The camera draws the body, toy and hand
in order and skips the transparent copy that receives pointer input.
The [camera tests](../../../../tests/babyz/babyz-camera.test.mjs) check that
order. The [browser check](../../../../tests/babyz/check_browser_authored_nursery.py)
compares pixels in the glass and the photo before pickup, during the
hold and after release with `--mirror-only`.
