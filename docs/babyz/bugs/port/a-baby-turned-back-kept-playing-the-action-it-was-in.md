# A baby turned back kept playing the action it was in

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby that the playable Nursery turned back into the room played up to five more frames of the action it was in before it crawled back. This page gives the failure, its cause, the fix and the check that verifies it.

When the baby crawled out at an edge of the room, the page turned it to face back into the room and then showed up to five more frames of the action it was in, at the new turn, before the crawl back started. The original starts the crawl back in the same update.

**Cause.** The rule that turns the baby back calls `ResetStack(2, 5)` ([turning back into the room](../../autonomous-play.md#turning-back-into-the-room)). The page took the second argument as a count of frames to keep. `ResetStack` (VA `0x4d4997`) counts the frames left of the shown action in modes 1 and 2 and caps the count at that argument, and mode 2 then clears the list again, so it keeps no frame. It also pushes no `alignScripts0`, so the next frame is shown and glued to the frame before by the glue ball.

**Fix.** The [playback module](../../../../web/babyz/entry-playback.mjs) empties the queue at the turn back, pushes the crawl without its transition and shows the crawl's first frame in that update, with its glue ball where the frame before had it.

**Check.** A test in [`idle-goal.test.mjs`](../../../../tests/babyz/idle-goal.test.mjs) turns a crawling baby back in the middle of a transition and finds the crawl's first frame shown in that update at turn 128, moved by the glue ball. Run it with `node --test tests/babyz/idle-goal.test.mjs`. `python -m tests.babyz.check_browser_authored_nursery --turn-back-only` checks the same step in Chromium. The step was not compared with the running original game.
