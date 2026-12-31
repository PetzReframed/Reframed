# Watching a toy in the hand

A newborn could ignore an unfamiliar ball held near the floor until the player let go. [Entry playback](../../../../web/babyz/entry-playback.mjs) skipped the glance event for an unnamed toy in the hand and required a loose toy for every step of [investigation](../../autonomous-play.md#investigating-an-unfamiliar-toy).

A pickup or a glance at the hand can now interrupt babbling to start the investigation. The baby can recognize the toy straight away. After an approach the baby watches a toy still in the hand, even when a loose one could have been learned at once. The player keeps hold of it throughout the investigation.

The [generated room tests](../../../../tests/babyz/idle-goal.test.mjs) check learning on the fifth update, watching a small toy and lifting it above the floor before the watch ends. The [original instruction comparison](../../../../tests/babyz/test_installed_event_search.py) checks how the plan finds the holder, takes the watch branch and rechecks the distance.
