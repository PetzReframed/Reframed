# A quick second pickup could skip the lift

Release a baby high above the floor early in a lift and catch it again before it lands. The house could skip the second lift or pick a pose for a baby already in the hand. A release from standing could also skip the remaining frames before the fall.

[The room generator](../../../../tools/babyz/pose_preview.py) now chooses the next pickup from the number of frames shown and the number left. [Playback](../../../../web/babyz/entry-playback.mjs) finishes a standing lift before the fall as it does for sitting and lying down. The [pickup comparison](../../poses-and-saves.md#pickup-and-landing) checks the original stack reset and pose selection. [Generated frames](../../../../tests/babyz/test_nursery_inventory.py) cover the changeover and [the playback test](../../../../tests/babyz/nursery-entry-playback.test.mjs) follows a release from standing.
