# The desktop loading screen overflowed small windows

[Documentation](../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

During startup, the desktop app fits the game into the window before
the first room is ready. Checking for a room restores the page margins
and scrollable viewport. A second layout at the same scale reused the
previous measurements and left those styles in place. At 1024 by 742
the padding added 32 pixels of vertical overflow.

[Page layout](../../../../web/shared/browser-mobile-layout.js) reapplies
the desktop fit whenever the room check restores the page and finds no
room to lay out. The [layout test](../../../../tests/petz/browser-mobile-layout-arrange.test.mjs)
repeats the check at the original size and in narrower and shorter windows.
