# The next Postcards dialog uses a deleted picture

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The original Postcards dialog keeps the handle of the chosen picture after it deletes the picture, so the next dialog converts a deleted bitmap. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The Postcards dialog (dialog 225, procedure `Petz 5.exe` `0x417010`) keeps the
chosen postcard picture in `659764` across dialogs, as it keeps a browsed file
(`659768`, `65976c`). Its WM_DESTROY (`41705d`) DeleteObjects the four pictures
(`658acc..658adb`) but leaves `659764` naming one of them, and WM_INITDIALOG
(`417700`) loads new ones without touching it. The next dialog's first rebuild
(`416eb0`, `416f5e` DibFromBitmap) therefore converts a deleted HBITMAP. On
Windows NT GDI the stale handle is rejected and DibFromBitmap returns NULL, so
that postcard shows the photo on black until a picture is chosen again; on
Windows 9x the handle could name a different object.

The port fixes it.
[The Postcards dialog](../../../../../web/petz/native-postcard-dialog.js)
remembers the chosen picture's slot when WM_DESTROY deletes the pictures and
clears `659764`; WM_INITDIALOG, after loading the pictures, points `659764` at
the newly loaded picture of that slot. This is the smallest change that keeps
the original's intent (it deliberately keeps the chosen background, as it does
for a browsed file); clearing the handle alone would leave the same photo on
black. A browsed file is unchanged. `tests/petz/native-postcard-dialog.test.mjs`
(the WM_INITDIALOG test) chooses a picture, closes and reopens the dialog and
requires the new handle of the same slot under the photo; it failed before the
fix. `tests/petz/test_native_postcard_dialog.py` pins the original bodies. Saves are
unchanged.
