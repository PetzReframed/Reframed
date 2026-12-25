# Putting a toy away left activities for that copy in the queue

A baby could keep plans for a toy after the player put it in the [travelling chest](../../rooms.md#the-travelling-toy-chest). If the toy came back out soon enough, the baby could pick up an old investigation or continue a lesson even when its personality draw should have cancelled both.

## When the baby changes its mind

In `Babyz.exe`, `ToySprite::AddInHostExtraCode` calls `AlpoSprite::AddInHostExtraCode` at `0x67a139`. If the toy has a previous holder at `+0x44f0` and the new host is the travelling chest, it sends event 1 with the toy and that holder (`0x641cbc–0x641d2c`). `EventList::PushEvent` requires a baby directly in the room and combines duplicate events (`0x5a39ac–0x5a3a46`). A high chair or a bathtub holds its occupant separately.

`HandleEvents` applies the [personality draw](../../autonomous-play.md#putting-a-toy-in-the-chest) to an item that passes the check for a non-pet (`0x53075a–0x5307bf`). On a miss, the hand as previous holder lets the event reach `GotPlayedWith` and the ordinary search (`0x53100b–0x531062`).

On a hit, `DeleteAllGoalsWithSprite` compares both sprites of each goal and its plan at offsets `+0x14`, `+0x24`, `+0x54` and `+0x64`. It deletes each match directly, including the current activity, and checks the shifted queue again (`0x5acb98–0x5accfb`). It skips the plan's cleanup. The following `MaybeAddPauseGoal(-1, NULL)` can still start a drop or a throw of a toy the baby holds. With empty hands the missing goal class rules out a pause (`0x53081e–0x530838`, `0x5555d2–0x555a8e`).

## House checks

[The chest](../../../../web/babyz/chest.mjs) reports a successful hand drop separately from a saved placement or a change of chest. [Entry playback](../../../../web/babyz/entry-playback.mjs) checks the actual toy even when an instrument or a moving toy has a separate description.

The [chest](../../../../tests/babyz/chest.test.mjs) and [queue](../../../../tests/babyz/goal-manager.test.mjs) tests cover refusal, exact copies and the held toy. [Generated babies](../../../../tests/babyz/idle-goal.test.mjs) exercise the draw boundaries, an interrupted lesson and a soft toy. The [installed comparison](../../../../tests/babyz/test_installed_goal_manager.py) checks the original instructions. Picking toys directly from an open chest has not been compared in a running original room.
