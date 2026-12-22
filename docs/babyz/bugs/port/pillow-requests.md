# A baby on a pillow could not ask for a pickup

Set an awake baby on the [White or Blue Pillow](../../toys.md#the-white-and-blue-pillow) away from the room edges. The baby can reach out and ask to be picked up. A lift answers the request. If the baby gives up asking, it can settle back on the pillow. A baby already looking for a toy can spot it and leave the pillow to play.

[Entry playback](../../../../web/babyz/entry-playback.mjs) used to limit [requests](../../autonomous-play.md#asking-for-the-player-or-looking-for-a-toy) to babies on the floor. The regular care search now lets a request interrupt an awake sit.

## How the original chooses a request

- The awake landing adds goal 18 at priority 99. The sit leaves the search and busy flags at `+0x19` and `+0x15f` clear (`0x5ca8a9`, `0x547814–0x54786f`, `0x5aa6ff`, `0x5aa29f`).
- Every 141 updates the care check can call `GenerateNewGoal` after its first search. This 15 percent chance leads to a search in context 3 (`0x55abd4–0x55ac03`, `0x454162–0x4541a8`).
- Goal 39 allows that context while the baby is awake and free of a cry. The goal excludes a baby soiling a diaper or greeting a playmate. The sit passes these checks (`0x5509b1–0x5509ee`, `0x550ace–0x550bd9`). The usual tests for the target, timing, position and chance still apply.
- The request weighs 100 at priority 99 (`0x55105f–0x551065`). The sit waits at equal priority (`0x5ab83f–0x5ab860`, `0x5ab921`). A requested lift clears concept 31 and starts the wait before another search (`0x539d5e–0x539d90`). Finding a toy discards the waiting goals before adding play (`0x5511d2–0x551459`).

[Generated room cases](../../../../tests/babyz/idle-goal.test.mjs) cover both pillows, lifting the baby, finding a ball, resuming the sit, the 15 percent boundary and a nap. [Installed comparisons](../../../../tests/babyz/test_installed_goal_manager.py) check the search and priority instructions. These sequences have not been compared with a running copy of the original game.
