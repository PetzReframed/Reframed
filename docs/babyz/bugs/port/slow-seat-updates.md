# Sitting down slowed care

The baby used to slow down on a couch, slide or pillow and when sitting at a book, Floor Piano or Drum. A 25-update glide took about 1.8 seconds, and illness and diaper checks 141 updates apart took about ten seconds.

The [original room timer](../../autonomous-play.md#update-timing) requests a frame every 30 ms. State 14 uses the same glide for the crib, couch and slide. The pillow uses state 13. Both states run after the care checks in each active update. The original divides certain frame counts by 14 to measure time in the game. Using that divisor as the browser's update rate stretched the entire action.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now requests the next update after 30 ms through the approach, landing and play. At that interval the glide takes 750 ms and 141 updates take 4.23 seconds. The energy clock still uses elapsed time.

The same mistake kept a [piano key](../../toys.md#the-floor-piano) down for about 286 ms after a baby's strike. [The instruments](../../../../web/babyz/intercom.mjs) now use 120 ms for the four updates to release a key. They use the page clock to estimate the original counter boundaries at 14 updates for the piano and 28 for the Drum.

The [seating cases](../../../../tests/babyz/nursery-crib.test.mjs) check the landing, movement and recovery interval, including a late energy update. The [book and music cases](../../../../tests/babyz/idle-goal.test.mjs) check the same delay through the landing and play. The [piano](../../../../tests/babyz/floor-piano.test.mjs) and [Drum](../../../../tests/babyz/drum.test.mjs) cases check the counter boundaries. The [timer](../../../../tests/babyz/test_installed_garden.py), [room](../../../../tests/babyz/test_installed_rooms.py), [pillow](../../../../tests/babyz/test_installed_pillows.py) and [instrument](../../../../tests/babyz/test_installed_toys.py) comparisons check the instructions in the original installation.
