# The Back Yard ran slowly

The [bunny](../../toys.md#the-bunny) had a chance to visit only once every ten seconds and moved slowly once it arrived. The [outdoor recordings](../../rooms.md#the-outdoor-recordings) had long gaps too.

The page ran 14 frames each second. The [original shell](../../autonomous-play.md#update-timing) requests a frame every 30 ms. On each completed frame it advances the frame count and calls the active room's update. The Back Yard updates its sprites first. It then checks that count for a multiple of 14 before checking sounds and a multiple of 140 before drawing for a bunny (Back Yard RVAs `0x1429–0x1488`).

A second timer could drift even at the right rate. In the house, [entry playback](../../../../web/babyz/entry-playback.mjs) now advances the [yard](../../../../web/babyz/back-yard.mjs) once per completed house frame, after the butterflies. A standalone yard uses its own 30 ms timer. At that rate it checks sounds every 420 ms and draws for a visit every 4.2 seconds. Each visit draw still has a 5 in 100 chance when the yard has no bunny. Leaving removes the visitor and stops the sounds. The frame count continues so the next visit and sound checks stay on schedule.

The [yard test](../../../../tests/babyz/back-yard.test.mjs) checks the first sound, a repeated sprinkler cue and a return from another room. The [bunny test](../../../../tests/babyz/bunny.test.mjs) times the first hop and the signal the baby can respond to. The [room comparison](../../../../tests/babyz/test_installed_room_scenes.py) checks the original frame counter, visit test and machine waits. These intervals describe the requested timing. Actual playback can take longer under load.
