# Bitmap fills use pixel width as bit depth

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The original generic surface fill takes the bit depth from the byte stride divided by the rectangle's width, so a full-width 24-bit bitmap is not filled and narrower rectangles can take a wrong branch. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original generic surface fill at `0x450820` divides its byte stride by the
clipped rectangle width at `0x45096a..0x450977`, then compares that result with
8 and 24. A full-width 24-bit bitmap produces 3 and receives no fill; narrower
rectangles can select an unrelated branch. Its horizontal offset calculation
at `0x450914..0x45091a` also adds pixel coordinates directly to a byte offset.

[PictureFrame bitmap rendering](../../../../../web/petz/native-picture-frame-bitmap.js) obtains
the actual surface bit depth and converts the horizontal coordinate to bytes.
Palette-index remapping and clipping are retained. [Pixel regressions](../../../../../tests/petz/native-picture-frame-bitmap.test.mjs)
verify full and clipped 24-bit fills, including untouched margins. The
[original source evidence](../../../../../tests/petz/test_native_picture_frame_bitmap.py) pins
the offending instructions and the complete fill body.
