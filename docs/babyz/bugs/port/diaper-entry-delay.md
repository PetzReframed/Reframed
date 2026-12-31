# Changing rooms delayed a full baby's diaper countdown

A baby who had just eaten could miss the first chance for a shorter
countdown after visiting several rooms. The check used active play time,
which starts after the wait at each door.

The original increments field `+0x46c8` before the room entrance delay.
When the other conditions hold, `0x55a8c1` tests whether that count
exceeds 2,520. The [house](../../../../web/babyz/entry-playback.mjs)
now counts those updates and keeps them through a change of group.
Time spent in a crib while the player is in another room stays out of
this count.

The [care tests](../../../../tests/babyz/idle-goal.test.mjs) separate
active time, entry and time away on both sides of the threshold.
The [original comparison](../../../../tests/babyz/test_installed_goal_manager.py)
checks the countdown rule.
