# Idle play skipped toy discovery

A baby could pick an unfamiliar toy during ordinary idle play. A newborn could also glance at a nearby toy without investigating it because the house checked whether the baby knew a word for it.

The ordinary search now keeps the toys whose classes the baby recognizes. It checks the class after trying a favorite and before drawing an index. A nearby loose toy can start [an investigation](../../autonomous-play.md#investigating-an-unfamiliar-toy) even at speech stage zero. Other ways to learn include looking around the room and watching the player set a toy down.

The [generated room checks](../../../../tests/babyz/idle-goal.test.mjs) cover a first discovery, a favorite, copies of a familiar class and a preview without the investigation actions. The [original instruction checks](../../../../tests/babyz/test_installed_event_search.py) cover both glance events and the order of the ordinary search.
