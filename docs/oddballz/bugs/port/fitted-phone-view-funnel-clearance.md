# Fitted phone views need space above the funnel

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

Fitting the absolute minimum 375 by 300 playpen put the Shelf against the top
edge. A held creature could not reliably enter the funnel after a two-finger
release there.

Scale to Screen uses a 640 by 480 playpen, leaving space above the default
Shelf position. The entire playpen is scaled into the phone's available area.
Native Room keeps its adaptive boundaries, and zoom changes only presentation.

The focused layout check covers clearance and camera centering. The hosted
Chromium phone check hatches a creature, lifts it with real touch contacts,
returns it through the funnel, and recalls it after a saved-profile reload.
That check passed. Physical-phone acceptance remains pending.

[Phone layout](../../../../web/oddballz/phone-view.js) ·
[Layout checks](../../../../tests/oddballz/oddballz-phone-view.test.mjs) ·
[Browser interaction checks](../../../../tests/oddballz/check_browser_oddballz_playpen.py)
