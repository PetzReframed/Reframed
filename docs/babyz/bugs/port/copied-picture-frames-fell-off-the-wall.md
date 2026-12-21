# Copied picture frames fell off the wall

In the Nursery, a photo from **Put in new picture frame** fell when released over clear wall space. The red frame already on the wall could hang in the same spot.

Only the fitted frame had the hanging pose and ran the [wall test](../../toys.md#the-yellow-red-and-blue-picture-frame). All three frame colors now have that pose. The hand can move a frame from the Attic to a room with a wall through the toy chest. The Attic itself has no wall region.

[The room](../../../../web/babyz/intercom.mjs) checks the saved physical flag before matching the position to the correct pose. A camera or closet copy from an earlier save starts on the floor if the flag is missing. A camera copy still restores its gallery picture. Right-click any frame to replace its picture with a bitmap.

[Frame tests](../../../../tests/babyz/picture-frames.test.mjs) cover slow and fast releases, obstructions, remounting a photo, dropping it and opening an older record. [The stock data checks](../../../../tests/babyz/test_installed_picture_frames.py) compare the nine poses and the hook sounds for each color.
