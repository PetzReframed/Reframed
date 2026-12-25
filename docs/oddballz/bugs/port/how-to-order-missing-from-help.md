# How To Order was missing from Help when enabled

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

The Help menu omitted How To Order even when the retail order dialog was available and the deployment enabled its command. Alt+H followed by O also failed to open the dialog.

The game applied the deployment settings to the command button. When building the Help menu from that button, the shared menu platform applied its own default hidden list a second time. The Oddballz menu now takes visibility from the command button. The [ordering tests](../../../../tests/oddballz/oddballz-egg-info-page.test.mjs) exercise the mnemonic with the command enabled, hidden and disabled.
