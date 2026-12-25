# Desktop icons used a different frame from Petz

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

Windows enlarged the unframed 32-pixel browser icon for desktop shortcuts.
The macOS icon also lacked the frame. Linux used the larger web frame.

The [desktop configuration](../../../../desktop/oddballz.conf.json) now selects
icons packaged with the same frame templates as Petz. The [icon tests](../../../../tests/oddballz/test_oddballz_site_icons.py)
compare the outer pixels of each size with Petz and check the original Oddballz
symbol inside. The browser keeps its own tab icon.
