# Tapping a baby's Drum started a tug

A press on a [Drum](../../toys.md#the-drum) held by a baby used to start the ten-update tug for ordinary toys. The player could neither join in the beat nor pick up the Drum by its body on the first press.

In the original, the landing and music states pass a false seventh argument to `CharacterSprite::AttachSprite` (`0x60520c–0x605238`, `0x605875–0x6058a1`). That selects shift mode −1 (`0x5d80bc`). `SetControlSprite` sets the control sprite at `+0x39ec` and leaves `+0x39fc` empty (`0x4d5f6d–0x4d6078`). `HandleUserTugging` needs that second pointer (`0x55b16f`). With this grip, the Drum's own `RunClicks` accepts beats across the whole head and calls `DetachSprites(−1, 666)` and `AttachedToGrabbing` on a press below it (Drum RVA `0x13e0–0x1678`).

The [toy controls](../../../../web/babyz/intercom.mjs) now check the current frame in the baby's hands. A tap on the head adds to the same beat count as the baby's strike. The overlap between head and grip still beats and lifts a loose Drum.

[Drum tests](../../../../tests/babyz/drum.test.mjs) cover both sides of the boundary, a visiting baby's grip, an occupied hand and a shared third beat. The installed checks cover the [attachment](../../../../tests/babyz/test_installed_play_music.py) and [Drum module](../../../../tests/babyz/test_installed_toys.py). The timing has not been compared with a running original game.
