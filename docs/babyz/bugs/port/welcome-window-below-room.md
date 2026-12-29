# The Welcome window extended below the Babyz room

[`welcome-page.mjs`](../../../../web/babyz/welcome-page.mjs) and [`classic-ui.mjs`](../../../../web/babyz/classic-ui.mjs) centered classic Windows dialogs against `window.innerHeight` rather than the visible `#babyz-house` room viewport. On tall desktop monitors, `#babyz-welcome-dialog` added 224 extra height pixels and centered vertically in the browser tab, leaving the bottom of the changelog and the action buttons below the room frame.

[`browser-classic-dialog-layout.js`](../../../../web/shared/browser-classic-dialog-layout.js) now accepts an optional visible game area callback for fitting, centering, dragging and resizing classic dialogs. [`welcome-page.mjs`](../../../../web/babyz/welcome-page.mjs) bounds extra dialog width and height to `.room-viewport`, falling back to the browser viewport only on small portrait phone screens where the scaled room is shorter than the base dialog.

[`babyz-welcome-page.test.mjs`](../../../../tests/babyz/babyz-welcome-page.test.mjs) checks wide-tall and medium-width tall monitors alongside portrait phone viewports. [`check_built_house.py`](../../../../tests/babyz/check_built_house.py) checks that `#babyz-welcome-dialog` opens inside `.room-viewport` in Chromium.
