# House dialog buttons shifted on hover

[`browser-classic-dialog-layout.js`](../../../../web/shared/browser-classic-dialog-layout.js) gives flow-laid-out push buttons `margin: 2px 3px 2px 0` through `dialog[data-classic-flow] .nd-push` and `dialog[data-classic-flow] .nd-push:hover:not(:disabled)`. In the house stylesheet written by [`house_browser.py`](../../../../tools/babyz/house_browser.py), `.nd-window .house-dialog-footer .nd-push { margin: 0 }` overrode the unhovered selector by specificity while losing to the `:hover:not(:disabled)` selector. Moving the pointer across dialog footer and action buttons such as **Cancel** and **Clean Up** added top and right margins on hover and shifted neighboring buttons.

The house stylesheet now matches `:is(.nd-push, .nd-push:hover:not(:disabled))` on `dialog.nd-window` action rows and inline forms so push button margins stay at zero both at rest and on hover.

[`test_house_travel.py`](../../../../tests/babyz/test_house_travel.py) checks the emitted rule in authored house HTML, and [`check_built_house.py`](../../../../tests/babyz/check_built_house.py) verifies in Chromium that hovering **Cancel** and **Clean Up** in **Clean Up Toyz** keeps both button bounding boxes stationary.
