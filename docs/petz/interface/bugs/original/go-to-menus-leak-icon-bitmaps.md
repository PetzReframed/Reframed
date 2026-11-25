# Go To menus and More Scenes lists leak icon bitmaps

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The original Go To menus and the More Scenes list create a bitmap for each scene icon and lose it in four paths, so every opening leaks icon bitmaps. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Go To code obtains fresh bitmap owners through `4ce6c0` →
DownloadArea `4b0984` → `CreateDIBitmap` (`4601a8`), but loses them in four
source-proven paths:

- More Scenes dialog 215 allocates each painted row icon at `4104a6` and calls
  drawing helper `407aa0` at `410538`. Neither the row nor the helper deletes
  that bitmap; the helper only restores its source DC and deletes the DC.
- Menu builder `408db0` allocates an icon at `4093a3` before the home/travel
  quota checks. The zero-quota branches at `4093d5` and `409414` omit the row
  without releasing its icon.
- Home, travel and custom overflow replacements overwrite the previous row's
  bitmap at `40951d`, `4095d5` and `409806`, without retrieving or deleting it.
- Menu cleanup `408c90` destroys the parent menu at `408d67` before its next
  iteration can enumerate the attached custom submenu. Destroying a menu does
  not delete its application-owned bitmap handles.

`web/petz/native-goto-scene-list.js` now deletes the fresh row icon after the drawing
helper returns, including a zero return. `web/petz/native-goto-menu.js` releases
quota-omitted icons and displaced overflow icons, and enumerates both menus'
bitmap owners before preserving the original menu-destruction order. A failed
(nonthrowing) replacement retains the attached old icon and deletes only the
rejected replacement. These are targeted ownership corrections, not a broad
exception cleanup: thrown calls preserve the state reached before the failure.
Scene filtering, order, selection, navigation and original pet-file formats are
unchanged; original installation files are not modified.

Original-byte regressions in `tests/petz/test_native_goto_scene_list.py` and
`tests/petz/test_native_goto_menu.py` pin these allocation, omission and destruction
paths. The corresponding Node tests use actual browser-surface bitmap owners,
including repeated row painting, failed replacements and throwing cleanup.
The final focused gate passes 25 Node checks and 10 original-source checks.

The real-input worker browser check initially closed with 144 bitmap owners
(265,688 bytes) remaining. After all four repairs, both worker and main checks
close with zero bitmap, heap, window, stack, audio and watcher owners. They
exercise native Home/Travel overflow, exact seven/six-entry lists, keyboard
selection, cancellation, OK/double-click navigation and the original Wild West
first-visit notice. 

This browser evidence uses a labeled test OS work area of 1024×600 on a physical
1024×768 display; the default page's 13 scenes fit without overflow. Custom
submenu ownership is covered by component/source tests only: the installed
browser fixture has no custom scenes. Its lists also fit without scrolling,
so this check does not claim browser scrolling coverage.
