# Fit Room could miss the first tap after a drag

On a phone, choose **Options → Original Room Size**, choose **Move View**, drag the room and tap **Fit Room** immediately. Chromium could send the button both pointer events and the end of the touch without sending a click. The room stayed in Move View and the baby could not be picked up.

[Room navigation](../../../../web/babyz/house-travel.mjs) already moves the viewport with pointer events. During that drag it cancels the browser's default touch movement in the current room. Outside the drag, the browser keeps its normal touch handling.

The [input test](../../../../tests/babyz/house-travel.test.mjs) checks the start and end of that interval. The [stock house check](../../../../tests/babyz/check_built_house.py) pans a phone viewport, fits the room and picks up a baby. It also opens Go To immediately after a drag.
