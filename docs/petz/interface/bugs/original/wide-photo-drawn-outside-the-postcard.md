# A wide photo is drawn outside the postcard

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

For a photo 425 or more pixels wide, the move buttons of the original Postcards dialog allow offsets that place it outside the postcard, and the original then writes outside the bitmap's memory. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The Postcards dialog's move buttons (`Petz 5.exe` `0x4174d9`..`0x4176d2`) keep
the photo offset within x = +-(0xd4 - width/2) and y = +-(0x95 - height/2). For
a photo 425 or more pixels wide (299 or more high, both allowed up to 432 by
306) that range ends outside the 432 by 306 postcard: for a 430-pixel photo,
Right gives x = -3. The placement routine `43a4a0` has no bounds check; its
column (`(width difference / 2 + x) * bits`, shifted right unsigned at
`43a563`) then points far past the postcard's pixels, and a negative row
offset points before them, so the original writes outside the bitmap's memory.

The port fixes it.
[The Postcards dialog](../../../../../web/petz/native-postcard-dialog.js)
draws only the photo's pixels that land inside the postcard; a placement
inside it copies the original's rows unchanged, and the game keeps running.
`tests/petz/native-postcard-dialog.test.mjs` places a photo past the left, bottom,
right and top edges and a 430-pixel photo at x = -3, and checks the exact
postcard bytes; before the fix the port stopped with an error there.
`tests/petz/test_native_postcard_dialog.py` pins `43a4a0` and its unsigned column.
Saves are unchanged.
