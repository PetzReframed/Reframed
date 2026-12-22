# Portraits left out records, butterflies and food stains

With **Include background in photo** off, a record overlapping the baby disappeared from the portrait. The same happened to the Record Player, butterflies and food stains. A picture with the background showed these objects but could cut them off at the baby's edge.

The [camera](../../../../web/babyz/camera.mjs) had looked for toys only in the ordinary toy and prop drawings. It now also checks each loose disc, the player, live butterflies and the marks in the room. The player's rectangle decides whether its whole drawing joins, including its mounted record and needle. A disc stored in the chest stays out. A mark on an open door keeps its place in the crop while the door hides its picture.

The [camera tests](../../../../tests/babyz/babyz-camera.test.mjs) check the crop, the order of the pictures, a clip on an attachment, a packed record and hidden frames. The [installation comparison](../../../../tests/babyz/test_installed_media.py) checks [which objects can join a photo](../../photos-and-baby-book.md#the-camera-on-the-house-page) and the separate drawing flag for a stain.
