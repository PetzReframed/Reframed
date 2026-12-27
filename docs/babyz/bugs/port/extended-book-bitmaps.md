# A newer bitmap could leave a blank page in the original game

A picture can display in the gallery and still fail in an exported Baby Book.
The original `OpenDIB` reads a 12- or 40-byte header (`0x476e48–0x476f61`).
It rejects the 108- and 124-byte headers used by Windows V4 and V5 bitmaps.
The book then has no picture to draw.

The [book writer](../../../../web/babyz/local-files-plan.mjs) converts these
photos in the ZIP. It keeps indexed palettes and writes rows bottom up.
For pictures with channel masks it stores the RGB values in a 24-bit bitmap.
The copy omits alpha and colour profiles. Downloading an individual imported
photo still returns the original bytes.

The [File Manager tests](../../../../tests/babyz/babyz-local-files.test.mjs)
check the header, row padding, row order, palette and 16- and 32-bit masks.
The [installation checks](../../../../tests/babyz/test_installed_media.py)
cover the header test in the executable. Opening the ZIP's contents in a
running original game remains unverified.
