# A baby on a pillow missed the Record Player

Start a song while a baby sits awake on the [White or Blue Pillow](../../toys.md#the-white-and-blue-pillow). The baby can turn to the Record Player and [dance, sing or listen](../../autonomous-play.md#reacting-to-music). A baby that first notices a song already playing can resume the sit when it ends.

The port could select the reaction while still running the pillow's sitting action. The first approach to the player then failed. [Entry playback](../../../../web/babyz/entry-playback.mjs) now leaves the sitting state when the song cancels the sit or when the new goal takes its place.

## Two music events

- A song starts with event 17 (`0x639615–0x639627`). For a Record Player, toy type 47, this calls `EventMusic` (`0x530960–0x530969`, `0x530f37`). If the baby is awake and the current priority is below 100, it clears the goals before the search. This cancels the sit even when another activity wins (`0x5326c3–0x5326f8`).
- During a song, event 13 (`0x639b3a–0x639b4e`) skips that cancellation. Both events can draw goal 27 at priority 99 (`0x54c782–0x54c795`, `0x54c9e8`). The sit has the same priority. If the sit is still running, the new goal goes first and the sit waits with status 2 (`0x5ca8a9`, `0x5ab83f–0x5ab860`, `0x5ab921`).

[Generated room tests](../../../../tests/babyz/idle-goal.test.mjs) follow both events through the end of the recording and move the pillow after the baby resumes sitting. [Installed comparisons](../../../../tests/babyz/test_installed_goal_manager.py) check the two branches and the priority. These reactions have not been compared with a running copy of the original game.
