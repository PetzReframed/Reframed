# The baby showed the first frame of each action

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

On the floor the baby showed the first frame of every action for one update, a frame the original never shows. This page gives the failure, its cause, the fix and the check that verifies it.

Each time one action followed another on the floor, a transition included, the baby showed the new action's first frame for one update before the action went on. Every action so lasted one update longer than in the original, and where the first frame of an action differs from the last frame of the action before, the baby twitched at the join.

**Cause.** `PushStoredAction` ends every action it pushes with `alignScripts0`, and `PopScript` uses the frame it reads after that command for the alignment only: it lines the baby up with the frame before and reads on to the next frame, which the update shows ([the script queue](../../autonomous-play.md#the-script-queue)). The page's queue showed every frame it read.

**Fix.** The [preparer](../../../../tools/babyz/pose_preview.py) marks the first frame of each action that the queue plays with `data-align`. On the floor the [playback module](../../../../web/babyz/entry-playback.mjs) reads a marked frame for the alignment only: it runs the frame's cue and sounds, glues the baby by the glue ball, adds the difference of the two frames' headings to the turn where it is more than 6 either way, and shows the frame after it in the same update. When the queue ends with the marked frame, the page shows it, as the original does. In the crib, the high chair, on the changing table and in a floor sleep the page still shows that frame, because those states place the baby after each pop and their counts of updates were not checked against a pop that reads on.

**Check.** A test in [`idle-goal.test.mjs`](../../../../tests/babyz/idle-goal.test.mjs) plays the idle goal's crawl on a page model whose first frames carry the mark: the update that starts the goal reads two first frames, plays the cue of one and shows the frame after them, and each lap shows its second frame with the baby glued by its first. Run it with `node --test tests/babyz/idle-goal.test.mjs`. With `BABYZ_GAME_DIR` set, [`test_installed_crawl.py`](../../../../tests/babyz/test_installed_crawl.py) checks the marks of the Nursery's pose view. No browser check plays a page prepared from an installation, and the browser checks' authored frames carry no mark.
