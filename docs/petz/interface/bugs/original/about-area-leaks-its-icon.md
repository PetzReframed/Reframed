# About Area leaks its icon bitmap on every paint

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The original About Area dialog loads its icon bitmap on every paint and never releases it. This page gives the evidence in the original program, the port's correction and the checks that verify it.

*Verified, and corrected in the port.* Every repaint of About Area loads the
scene's menu icon (`4ce6c0`) and draws it, but never deletes the bitmap;
Windows frees the icons when the process ends.

The original About Area dialog (190) obtains a fresh bitmap owner on every
`WM_PAINT` and never releases it. Its paint arm (`40c170..40c1c8`) calls
`BeginPaint`, `Oberon::LoadAreaIcon` (`4ce6c0`, the Go To icon path, which
ends in `CreateDIBitmap`), the drawing helper `41a0a0` and `EndPaint`. Neither
the dialog procedure (`40c140..40c350`) nor `41a0a0` (to its return at
`41a38b`) refers to the `DeleteObject` import; `41a0a0` only borrows the
bitmap through a temporary device context and restores that context's
previous selection before deleting it. Every paint therefore leaves one
bitmap until the process ends: 25 by 25 pixels at 24 bits, 1,900 bytes, for
the Adoption Center's icon.

`web/petz/native-about-dialogs.js` now deletes the icon once `41a0a0` returns,
whatever it returns; a null icon is neither drawn nor deleted. As with the Go
To icons, this is a targeted ownership correction, not a broad exception
cleanup: a thrown call keeps the state reached before the failure. The
dialog's text, label, icon placement and painting are unchanged, and no file
format is affected.

`tests/petz/test_native_help_menu.py` pins the paint arm's calls and that neither
the procedure nor `41a0a0` refers to `DeleteObject`.
`tests/petz/native-about-dialogs.test.mjs` paints three times on an actual browser
surface platform: each icon is a live 25 by 25, 24-bit bitmap while `41a0a0`
draws it and is deleted right after, no bitmap is owned after any paint, a
null icon is neither drawn nor deleted, and closing the dialog has nothing to
release; the paint-order test records the deletion between the drawing and
`EndPaint`. Both tests fail on the code before the correction.

`tests/petz/check_browser_phone_dialog_frame.py` opens About Area once at each of
five phone sizes and then closes the game with its own Exit. Before the
correction the closed game held five bitmaps (9,500 bytes) and five heap
allocations on both runtimes, one Adoption Center icon per opening, and no
other owner; its `check_held` now requires every owner of the closed game to
be zero. With the correction the closed game holds nothing on either
runtime. In the headless Edge used here the check as it stands stops at its
first step, before any dialog opens, because the touch bar shows there only
after a touch; given one touch first by a scratch wrapper, it passes on both
runtimes with no finding. See
[testing](../../../testing/touch-input.md#dialogs-and-panels-inside-the-game-frame-in-phone-mode).
Limit: the icon measured is the Adoption Center's; About Area was not opened
in another scene by a check that then closes the game.
