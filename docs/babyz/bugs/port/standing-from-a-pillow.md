# A baby on a pillow missed standing practice

Set an awake baby at movement stage 4 or higher on the [White or Blue Pillow](../../toys.md#the-white-and-blue-pillow), away from the room edges. The baby can pause the sit to [try standing](../../autonomous-play.md#standing-practice). The usual chances of falling, getting help from the player and earning a movement stage apply.

[Entry playback](../../../../web/babyz/entry-playback.mjs) used to consider practice only on the floor. A sit now takes part in the same search. The baby leaves the sitting state when the new activity takes priority.

## How the original starts an attempt

The regular care check can call `GenerateNewGoal` during the sit (`0x55abd4–0x55ac03`). The sit targets a pillow, but the new search in context 3 supplies two empty sprites (`0x45417d–0x4541a8`). Both pass the standing filter's tests at `0x550463` and `0x5505e3`. The baby still needs enough energy and room, stage 4, a draw of at least 50 and a second draw below the urgency of variable 7 (`0x5502e8–0x550434`).

The attempt weighs 200 at priority 99 and selects plan 42 (`0x5507e8–0x5507ee`, `0x5508de`). At that priority the new goal wins the tie with the sit (`0x5ca8a9`, `0x5ab83f–0x5ab860`). A stage 4 baby that completes a fall without help can reach stage 5 on a draw below 15 (`0x59c11f–0x59c187`).

[Generated room tests](../../../../tests/babyz/idle-goal.test.mjs) exercise each pillow, the stage and chance boundaries and an earned stage. [Installed comparisons](../../../../tests/babyz/test_installed_goal_manager.py) check the search arguments and the priority. These attempts have not been compared with a running copy of the original game.
