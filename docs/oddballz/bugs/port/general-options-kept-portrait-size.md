# General Options kept its portrait size after the viewport shrank

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

On a phone, reopening General Options after the available space shrank could leave the Game Speed slider below the screen. A WebKit mobile check changed the viewport from 390 × 844 to 320 × 240 CSS pixels and found the slider center at y = 392. The screenshot showed the upper portion of the dialog at its portrait scale.

The classic layout previously fitted the dialog when it was built and on the window resize event. It now checks the viewport dimensions each time the dialog opens and when the visual viewport resizes. Reopening at the same dimensions preserves a window the player moved. [Classic dialog layout](../../../../web/shared/browser-classic-dialog-layout.js)

The unit regression changes the visible height before the window resize event. The phone browser check taps the slider in both viewport sizes and uses the keyboard to choose Pause and half speed. [Dialog regression](../../../../tests/oddballz/oddballz-classic-dialogs.test.mjs) · [Touch check](../../../../tests/oddballz/check_browser_oddballz_playpen.py)
