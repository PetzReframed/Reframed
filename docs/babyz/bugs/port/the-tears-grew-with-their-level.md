# The tears grew with their level

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A crying baby's tears started as small drops and grew to large ones, and shrank again after the cry. In the original they keep one size, a short streak of four or five pixels under each eye. They also lay over the baby's picture, so a turned baby, a baby in the high chair and a baby in the hand showed none. This page gives the failure, its cause, the fix and how it is checked.

**Failure.** On the playable Nursery and the house page a cry past its first sub-stage brought up tears at each eye that grew over its first ten updates. They had no part in the outline of the baby's shape. They vanished as soon as the baby was turned, lifted or put in the high chair, and did not show at all on a page whose pose view lacks the frames of the cry.

**Cause.** The page took the level that `BabySprite::TearsWellUp` (VA `0x52f857`) moves for the size of the tears, since the routine writes new diameters for the six balls at each step. Those diameters reach the baby only when the balls' groups are morphed, and `ScriptSprite::UpdateFudgers` morphs a group only when its level changes (`0x4e6f16–0x4e7023`). That happens once, in the first frame after the tears start, at the diameters of the first step ([the tears](../../live-drawing.md#the-tears)). And the page could not add a ball to a frame, as most of its frames were prepared pictures, so it laid prepared pictures of the tears over the floor's frames at turn 0.

**Fix.** The page draws every frame of the baby itself ([on the pages](../../live-drawing.md#on-the-pages)), and the tears are balls of the frame.

- The [converter](../../../../tools/babyz/baby_model.py) gives the form the six balls with the diameters of the first step, the base ball and the offset of each, and the lines that join them.
- The [playback](../../../../web/babyz/entry-playback.mjs) brings the balls up with the first frame it shows after the tears start and drops them with the first one after they have dried, and [`live-models.mjs`](../../../../web/babyz/live-models.mjs) draws them with that frame.

**Checks.**

- [`idle-goal.test.mjs`](../../../../tests/babyz/idle-goal.test.mjs) follows the tears of an authored baby through a cry: up with the next frame shown, up while the level rises and falls, gone with the first frame after the level is back at 0, kept by a cry that starts while they dry and kept in the hand. [`live-models.test.mjs`](../../../../tests/babyz/live-models.test.mjs) checks that their balls are drawn and can be hit only where the baby's place names them. Run them with `node --test tests/babyz/idle-goal.test.mjs tests/babyz/live-models.test.mjs`.
- [`test_live_models.py`](../../../../tests/babyz/test_live_models.py) compares an authored baby's live frames with the tears with the same frames prepared with them, pixel for pixel. Run it with `python -m unittest tests.babyz.test_live_models`.
- With `BABYZ_GAME_DIR` set, [`test_installed_live_baby.py`](../../../../tests/babyz/test_installed_live_baby.py) makes that comparison for the 19 frames of the entry at three turns and checks the diameters of the six balls. Run it with `python -m unittest tests.babyz.test_installed_live_baby`.

**Limits.** When the balls are morphed was read in the disassembly of the two routines, and no tracked check decodes it. The tears were not compared with a picture of the running original.
