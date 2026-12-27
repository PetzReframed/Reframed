# The camera could switch babies after a room change

Choose a playmate with **Take Other Babyz Photos**, then travel with the group. **Take Another Photo** could switch back to the first baby. Each room has its own [drawing of a playmate](../../../../web/babyz/house-playmates.mjs), and the camera remembered the drawing.

The original `BabyPhotos::DoPhotoDialog` (VA `0x505342`) keeps the last baby while that baby is still listed. The [house camera](../../../../web/babyz/camera.mjs) takes the playmate's adoption ID when the shutter fires and looks for that baby among the visible poses in the next room. If the playmate stays behind, the first baby starts the list again.

The [Baby Book](../../../../web/babyz/book.mjs) also used to send a portrait of the active baby to the old name after a rename in another tab. The [house](../../../../web/babyz/storage-page.mjs) supplies the active adoption ID and the first baby's identity. The [book checks](../../../../web/babyz/book-plan.mjs) resolve the pictured babies before and after saving to the gallery. This also protects a new first baby when Restore reuses a household's first roster key under the same name.

The [camera tests](../../../../tests/babyz/babyz-camera.test.mjs) cover a new pose, an absent playmate and reuse of a drawing. The [book tests](../../../../tests/babyz/babyz-book-window.test.mjs) cover a renamed baby, a portrait before the first explicit Save and a replacement baby during a gallery write.
