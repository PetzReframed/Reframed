# A baby waking on its tummy skipped a gesture and always crawled the same way

A baby stretching awake in the crib or on the floor always played the longer of two crawls. As it got up, the gesture and its sound were missing.

The original [sleep routine](../../sleep.md#falling-asleep-and-waking) pushes action 573 before 571 when the baby wakes from action 575 (`0x53ebe6–0x53ec53`). In `SCP/BABY`, 573 plays action 483 between two stretches. Its scripts last 37 and 35 frames. Action 571 chooses layered action 109 or 110 with equal chances just before body frame 7425, between cues 0 and 24.

The [preparer](../../../../tools/babyz/entry_animation.py) now shares both crawls with the changing table. It keeps the choice on the frame where the script makes it and includes both gestures when available. [Playback](../../../../web/babyz/entry-playback.mjs) draws the crawl from the baby's script choices. It draws the gesture when frame 7425 arrives and plays the sound at the offset in the selected child's script.

The [generated cases](../../../../tests/babyz/nursery-crib.test.mjs) follow both crawls through the last frame of 571. They cover a 49 percent draw in the crib and a 50 percent draw on the floor, including the delay before each sound. The [stock comparison](../../../../tests/babyz/test_installed_crib.py) checks the motion ranges, cue positions, shared groups and CU recordings.
