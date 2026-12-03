# Circle drawing loses row padding on some surface widths

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

Petz 5 draws balls on a 24-bit surface. Each pixel occupies three bytes, and each row begins on a four-byte boundary. At widths where the byte stride cannot be expressed in whole pixels, the original circle routines lose part of the distance between rows.

In the original executable, `XDrawPort::XFillNormalCircle` (`0x4657c0`) and `XFillEmbossCircle` (`0x465a70`) divide the surface byte stride by three using integer arithmetic. They multiply that result by the starting row, add the horizontal pixel offset, then multiply by three to obtain the destination byte offset. `_initCircleLookup` (`0x464790`) uses the same truncated pixel stride when building the circle's scanline steps.

For a 1366-pixel-wide surface, 4098 bytes of pixels plus two bytes of padding give a 4100-byte stride. The circle routine advances only 4098 bytes per row. At row 100 its start is 200 bytes early, shifting the ball and potentially writing a colour component into the wrong channel. A 1024-pixel surface has a 3072-byte stride and loses no bytes. These figures follow from the executable arithmetic. A retail Desktop session at an affected width has not been verified.

Reframed allocates the [renderer surfaces](../../../../../web/petz/native-world-renderer-surfaces.js) that use circle row tables with backing widths rounded up to a multiple of four pixels. At a logical desktop width of 1366, the renderer adds a 128-pixel margin on each side. Its 1622-pixel drawing surface uses a 1624-pixel backing row, so the circle and line routines both advance exactly 4872 bytes. Drawing, clipping and hit testing still use the monitor's logical bounds. The [surface allocation checks](../../../../../tests/petz/native-world-renderer-surfaces.test.mjs) cover the backing size, and the [circle row pitch checks](../../../../../tests/petz/native-screen-ballz-row-pitch.test.mjs) exercise circle drawing.
