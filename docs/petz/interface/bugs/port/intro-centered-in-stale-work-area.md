# Intro centered in a stale work area

The Welcome page could open near the upper-left of a large game window. Its initialization centered the dialog using the native shell's original work area before that area matched the browser viewport.

[The browser application](../../../../../web/petz/browser-native-application.js) supplies the visible viewport, excluding the cropped native caption strip. [Intro initialization](../../../../../web/petz/native-intro-dialog.js) centers the dialog in that rectangle. Native callers without a browser viewport retain the original shell calculation.

[The focused regression](../../../../../tests/petz/native-intro-dialog.test.mjs) supplies a large browser viewport while the shell retains its original dimensions and checks the resulting dialog position. It also retains coverage of the native fallback. This is a component check, not browser gameplay acceptance.
