# A camera frame could appear in the wrong room

Press **Put in new picture frame** and move to another room before the photo finishes saving. The camera could place the Red Picture Frame in the room you just entered.

The original `BabyPhotos::on_add_photo_to_new_photo_frame` (VA `0x503f44`) saves the bitmap and creates the frame in one button handler. The [house camera](../../../../web/babyz/camera.mjs) waits for the gallery to save the photo. It now checks that the room shown at the button press is still open before placing the frame. If the room changed, the message names the saved photo. You can [frame it from File Manager](../../photos-and-baby-book.md#local-files).

The [camera check](../../../../tests/babyz/babyz-camera.test.mjs) covers travel before and after pressing the button. In both cases the gallery keeps one photo with the room where you took it.
