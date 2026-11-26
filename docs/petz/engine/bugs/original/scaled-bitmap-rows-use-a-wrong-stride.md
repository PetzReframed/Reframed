# Scaled bitmap rows disagree with their allocated stride

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The original bitmap scaler rounds destination rows to four bytes while the allocator packs them, so the rows of a scaled bitmap whose width is not aligned drift and can be written outside the image. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original DIB allocator `0x43a180` allocates packed rows using
`width * height * bits / 8`. The scaler `0x436820` instead rounds the destination
row width to four bytes at `0x436a25..0x436a48`. For a 50-pixel-wide 24-bit
bitmap, the allocated stride is 150 bytes but scaled rows advance by 152 bytes,
shifting later rows and potentially writing outside the intended image.

[PictureFrame bitmap rendering](../../../../../web/petz/native-picture-frame-bitmap.js) advances
rows using the actual destination stride captured through its surface virtual.
[Regressions](../../../../../tests/petz/native-picture-frame-bitmap.test.mjs) verify non-aligned
bitmap widths, untouched margins, source restoration and every scaled pixel
from the original `PICTURE` BMP resource. [Source evidence](../../../../../tests/petz/test_native_picture_frame_bitmap.py)
pins the original allocator, scaler and conflicting stride calculation. These
rendering corrections do not alter `.pet`, `.dog` or `.cat` formats.
