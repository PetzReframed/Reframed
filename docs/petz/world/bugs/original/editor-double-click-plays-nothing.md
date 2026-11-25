# The Editor's "Double-Click a sound to play!" plays nothing

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Editor's sound pages say "Double-Click a sound to play!", but no dialog handles the double-click notification, so nothing plays. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Dialog 259 (the Editor's Contact Sound page)
says "Double-Click a sound to play!", but a double-click on a sound only
toggles the row, as a single press does, and nothing plays. The same holds on
pages 11 and 16 and in Add / Remove Sounds (dialog 208).

- **The list.** The sound list 0x4dd is subclassed with `10017170`. It
  handles WM_LBUTTONDOWN itself (`10015300` toggles the row under the press
  and stores the selection) and passes WM_RBUTTONDOWN (after its popup,
  `10015390`) and every other message to the ListBox. On a double-click the
  ListBox gets WM_LBUTTONDBLCLK and, since the list has LBS_NOTIFY, sends
  LBN_DBLCLK to the dialog.
- **The dialogs.** The Editor dialog's WM_COMMAND (`10015c30`, control branch
  `1001679f`) has no row for 0x4dd among ids 0x4d7..0x4e9 and returns 0. Add /
  Remove Sounds (`10012300`) compares the whole wParam with IDOK and IDCANCEL
  only. So nothing handles the notification, and nothing plays.
- **Fix.** On WM_LBUTTONDBLCLK `10017170` keeps the text of the row under the
  press in Editor +df8 (where the right press keeps the row for its popup; ""
  below the last row), then passes the message on as before. The LBN_DBLCLK
  arm of both dialogs then runs the popup's Preview Sound row 1000:
  XSoundPlay(+df8, 1) (`1000ec30`), then +df8 = "". A file that cannot be
  played shows the original "Could not play sound" message. The first press
  still toggles the row once, so a double-click toggles the row and plays it.
  Code:
  [`native-editor-sounds.js`](../../../../../web/petz/native-editor-sounds.js)
  and [`native-editor-dialog.js`](../../../../../web/petz/native-editor-dialog.js).
  No saved file or `.pet` data is affected.
- **Tests:** `tests/petz/native-editor-sounds.test.mjs` double-clicks rows of a
  recorded list: the row under the press plays from
  `<root>\resource\playscene editor`, LBN_SELCHANGE plays nothing, a
  double-click below the last row plays nothing, and an invalid file waits
  for "Could not play sound" through dialog 208's asynchronous procedure.
  `tests/petz/native-editor-dialog.test.mjs` checks the Editor dialog's arm. With
  real input, `tests/petz/check_browser_native_editor_property_pages.py --runtime
  main|worker` double-clicks Wind1.wav on page 7 twice: each double-click
  toggles it once and plays it once. `tests/petz/check_browser_native_editor_sounds.py`
  does the same in Add / Remove Sounds.
