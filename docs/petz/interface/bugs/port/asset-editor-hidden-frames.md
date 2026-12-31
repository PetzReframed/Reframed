# The Test Pen repeated an old image in the background

[AI Asset Editor](../../asset-editor.md)

The game could keep updating while the browser suspended animation callbacks in a hidden tab. The editor copied the last visible canvas. After switching drafts, even the first picture of a new trial could show the previous toy.

The [trial capture](../../../../../desktop/src/editor-trial.js) reads the latest frame available to the page. In worker mode it borrows a pending image from the [presenter](../../../../../web/petz/browser-frame-display.js) for the synchronous copy. The presenter keeps the image for display when the tab returns. A [main-thread trial](../../../../../web/petz/browser-asset-trial.js) can read the game window's drawing canvas directly.

The [presenter test](../../../../../tests/petz/browser-frame-presenter.test.mjs) checks two arrivals before the next animation callback and normal presentation afterward. The [workspace test](../../../../../desktop/tests/editor-workspace.test.mjs) checks framing and close-ups with a stale display canvas.
