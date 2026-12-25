# A ball beside a baby on a pillow stayed still

A baby sitting on a pillow could reach a ball with both hands without disturbing it. The [room update](../../../../web/babyz/entry-playback.mjs) used to check for contact only during floor play.

An awake sit keeps the pillow as the object of the baby's action. The baby skips the pillow and can nudge or use another toy every fourth room update. A sleeping baby leaves both alone. The cursor also protects a held toy, even when the room still lists it.

The [original state checks](../../../../tests/babyz/test_installed_crawl.py) cover the awake check at `0x559597`, the pillow at `0x5cab6d` and the cursor check at `0x649bf0`. The [playback test](../../../../tests/babyz/idle-goal.test.mjs) places a ball within reach of the same pose during a sit and a nap. It checks the first three updates and the fourth separately.
