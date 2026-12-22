# Carrying a baby paused the wait between requests

A baby could ask again too soon after a short lift or take too long to start looking for a toy after a long cuddle. The house measured both waits in updates of the goal planner. It also missed the wait that begins when the player answers a pickup request.

[Entry playback](../../../../web/babyz/entry-playback.mjs) follows two clocks for [requests and searches](../../autonomous-play.md#asking-for-the-player-or-looking-for-a-toy).

- The first 2,520 updates of an early visit can make the baby especially keen to be held. The original reads the baby's own update count at `+0x46c8` (`0x550a1c`). `RunUpdate` advances it even in the hand (`0x5874cf–0x5874de`). It stays still when the player leaves the baby in a crib and visits another room.
- The waits between requests use the game clock. Each occurrence counts until the elapsed shell frames reach 14 times its period in seconds (`0x453752–0x453766`). The clock keeps running during a lift and while the player is away from the crib. A search for a toy or food checks for a match every tenth shell frame (`0x57a645–0x57a67f`).

When the baby wants the player, a lift clears that want and records a search on the same frame (`BabyStateHeld`, `0x539d5e–0x539d90`). Lifting a baby that wants food leaves that request and its search history alone.

[Generated cases](../../../../tests/babyz/idle-goal.test.mjs) check the 2,520-update limit, a requested lift and a lift during a food request, the 420- and 1,680-frame waits, and a toy found on the tenth shell frame after time away. The [installation comparisons](../../../../tests/babyz/test_installed_goal_manager.py) check the original counters, the pickup calls and the search clock.
