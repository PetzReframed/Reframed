# Unrelated taps could interrupt a solo

Tap a key while a stage-seven baby is playing the Floor Piano. Wait a few seconds and tap once more. The baby used to leave a space for the player even if the first tap had come at the start of a long solo.

The original counts a player's hits on either instrument at `0x532701`. Every fourteenth house update removes one hit before the events for that update arrive. The counter is at `+0x7440` in the baby and `+0x38f0` from the update pointer. The [musician](../../../../web/babyz/entry-playback.mjs) checks for at least two hits every fourteen updates of the solo. The two clocks need not line up.

The [piano tests](../../../../tests/babyz/idle-goal.test.mjs) check the notes before and after a quick series of taps. The [stock comparison](../../../../tests/babyz/test_installed_play_music.py) covers the count, the decrement at `0x58770c` and the decision to start a [jam](../../autonomous-play.md#playing-music).
