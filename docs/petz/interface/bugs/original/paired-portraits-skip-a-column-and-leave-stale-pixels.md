# Paired pet portraits skip the first image column and leave stale pixels

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

When the original combines two pet portraits, its padding scan skips the first image column and its clearing loop writes one pixel again and again, so stale pixels stay in the picture. This page gives the evidence in the original program, the port's correction and the checks that verify it.

When combining two pet portraits, `4d3620` shifts the first picture left to make
room for its partner. Its original padding scan tests columns `0, 0, 1, 2, ...`
while advancing the padding counter on every pass. A first image pixel at column
6 therefore produces a padding count of 7 and is skipped by the subsequent
shift; the last column of a 108-pixel image is never examined.

The original trailing-span clear at `4d3b8e..4d3be9`
computes a row interval, but its inner loop (`4d3bba..4d3bd0`) repeatedly writes
the same BGR pixel: the counter decreases while the destination pointer never
advances. Other pixels in that interval retain the pre-shift picture.

[Reframed's portrait compositor](../../../../../web/petz/native-pet-picture.js)
scans every column once, retaining the first foreground column in the shift,
and clears every pixel in the trailing interval. The original interval-start
formula, preceding pixel, palette background and partner placement remain
unchanged; the formula uses the corrected padding count.

The [pixel regression](../../../../../tests/petz/native-pet-picture.test.mjs)
reproduces the stale pixels before the correction and verifies all 80 rows
afterward, including the shifted image, preserved boundary column and transparent
partner. [Executable evidence](../../../../../tests/petz/test_native_pet_picture.py)
pins the complete portrait routine, scanner register progression, exact interval
calculation and defective clearing loop. Pixel coverage also includes foreground
confined to the last column. Bitmap ownership and saved-pet file layout are
unchanged.
