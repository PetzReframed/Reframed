# The baby missed a distant Red Toy Car

Put the Red Toy Car about 200 pixels to one side of a baby. The baby
could react to a turn or a beep but would overlook the quiet car during
an ordinary glance. The house used the 150-pixel range of a ball for
every toy.

The [original glance](../../../../tests/babyz/test_installed_glance.py)
checks Mouselike, adjective 37, at `0x57fcc5–0x57fcdb`. A value above 50
gives a toy the same 300-pixel margin as the cursor. The
[car's initializer](../../../../tests/babyz/test_installed_event_search.py)
sets 60 at `0x10001585`. The [room preparer](../../../../tools/babyz/nursery_browser.py)
includes that value with the car.

[The glance](../../../../web/babyz/entry-playback.mjs) now uses the
rating when the baby looks around the room, after being put down and
when checking the toy in the player's hand. A page without a rating
uses the car's original value. The [play tests](../../../../tests/babyz/idle-goal.test.mjs)
check where the baby looks on either side of the distance and rating
thresholds without sending a sound or a turn.
