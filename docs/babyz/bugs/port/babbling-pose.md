# Babbling made every baby sit the same way

Watch the two visitors after their [entry](../../autonomous-play.md#fresh-entry). If both start to babble, each can keep the pose from the end of the greeting. Previously both changed to the same sitting action. A baby finishing a crawl also went through two extra transitions just to babble.

## Original decision

The first call to `BabyPlanBabble::Execute` gets a resting action for the baby's current script state and stores it in the plan at `+0xd4` (`0x568944–0x568957`). The phoneme is drawn separately. When the baby faces the player, step 4 passes that stored action to `PlayScript3` (`0x568b79–0x568b88`). Each repeat goes back to step 4 (`0x568cc9–0x568d0b`).

The case table in `GetNearestActionForCorePose` (`0x5942ad`) gives the visitors actions 1 and 3 from script states 2 and 4. A crawl in state 5 also gets action 3. The baby returns to state 4 and can stay there through the [babble](../../autonomous-play.md#babble). A landing in state 3 still gets action 2. Looking around at toys calls for action 2 directly (`0x56f114–0x56f11e`).

## House checks

[Entry playback](../../../../web/babyz/entry-playback.mjs) saves the action before the turn and uses action 2 when the pose view lacks the requested frames. [Generated babies](../../../../tests/babyz/idle-goal.test.mjs) exercise the visitors' voices and poses, crawling with and without a turn in place, and resting after walking or playing an instrument. The [goal manager test](../../../../tests/babyz/goal-manager.test.mjs) changes the baby's posture during the turn and checks the first action and its repeat. The [installed comparison](../../../../tests/babyz/test_installed_goal_manager.py) decodes the selection, the script states and the call to play the action. It does not compare a live recording of the original game.
