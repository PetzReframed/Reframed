# A curl without a texture number hid the hairstyle

An imported baby could lose an entire saved hairstyle because one
`[Add Ball]` row ended at the group number. The house rejected the
whole list. The offline preview could skip the individual curl.

Some stock hair tips use this shorter form. The original
`ReallyLoadLinezFile` sets the texture to −1 at `0x4bca6e` before
reading the optional field. The [stock reader](../../../../tools/babyz/adoption.py)
already uses that default.

The [save reader](../../../../web/babyz/save-layout.mjs) now accepts
13 to 15 integers. The [house](../../../../web/babyz/live-models.mjs)
and [offline preview](../../../../tools/babyz/pose_tears.py) use the
ball's fill color when the texture number is absent. The row still
occupies its own slot so lines can connect to the right balls.

[Generated saves](../../../../tests/babyz/house-appearance.test.mjs)
compare a short row with explicit defaults in a live frame and a
portrait. The [preview checks](../../../../tests/babyz/test_saved_appearance.py)
cover a saved tuft and the six tear attachments.
[Restore](../../../../web/babyz/storage-page.mjs) can still recognize a
retake that omitted the list. The [restore check](../../../../tests/babyz/babyz-storage.test.mjs)
also changes one pixel to check that the older picture must match exactly.
