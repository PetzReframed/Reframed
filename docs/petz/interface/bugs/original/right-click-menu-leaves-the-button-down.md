# A right-click menu leaves the right button "down"

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

While a menu is open the original ignores the release of the right button, so after a right-click menu closes the game still records the right button as held until the next right press. This page gives the evidence in the original program and what the port does with it.

*Verified from the original bytes; pinned in `tests/petz/test_native_paint_module.py`.*
Before opening a menu such as the Paint Can colours, `405b70` sets Shell `+554`.
While `+550` or `+554` is set, the WM_RBUTTONUP handler (`403e2c`) ignores the
release, so Application `+2d` still says the right button is held after the
menu closes. Only the next right press (`403de5`) clears it. It also logs the
game's own "... never got WM_RBUTTONUP message" (`0x63add4`). The port keeps
this flag as it is. Only the browser's refresh checkpoint looks past it, to
the physical button state (see [file storage](../../file-storage.md)).
