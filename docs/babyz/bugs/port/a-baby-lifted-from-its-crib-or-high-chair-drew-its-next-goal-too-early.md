# A baby lifted from its crib or high chair drew its next goal too early

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby lifted awake from its crib or its high chair and put down on the floor drew its next goal in the update that ends the landing. The original draws it one update later. This page gives the failure, its cause, the fix and the check that verifies it.

On the Nursery's room page and the house page, the final landing frame hands the baby back to the planner 30 ms later. The page drew Babble, Idle or LookAroundAtToys in that hand-off update after every landing, and a drawn Babble or LookAroundAtToys showed the first frame of transition 286 there.

**Cause.** The page had no goal manager. It treated every landing as the end of a goal whose byte `0x15c` was set, which `ResumeAfterHeld` deletes before it draws the next goal at once. In the original `BabyStateHeld` deletes an active goal 12, the high chair's, or goal 15, the crib's, when the baby is lifted (`0x53a071–0x53a0ac`, `0x53a183–0x53a1f8`). At the landing no goal is left. `SetGoalProcessing` turns goal processing on and finds neither a goal to delete nor a plan to restart (`0x5acb05`), so the next `UpdateGoals` draws the goal ([the goal manager](../../autonomous-play.md#the-goal-manager)).

**Fix.** The [playback module](../../../../web/babyz/entry-playback.mjs) runs the original's goal manager. The crib's drop adds goal 15 and the high chair's drop adds goal 12, and the pickup deletes them as `BabyStateHeld` does. After such a landing the page updates the goals in the next update, 30 ms after the hand-off, and the drawn goal's frames start there.

**Check.** A test in [`nursery-crib.test.mjs`](../../../../tests/babyz/nursery-crib.test.mjs) puts a baby into its crib, lifts it awake and puts it on the floor. The hand-off shows the final landing frame and draws nothing, and the next update draws Babble and shows its first frame. Tests in [`goal-manager.test.mjs`](../../../../tests/babyz/goal-manager.test.mjs) check the same deletion for the crib's and the high chair's goals. Run them with `node --test tests/babyz/nursery-crib.test.mjs tests/babyz/goal-manager.test.mjs`.
