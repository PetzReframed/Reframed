# A pillow kept a baby out of a playmate's throw

With two babies who [dislike one another](../../autonomous-play.md#throwing-a-toy-at-a-playmate), seat one on a [White or Blue Pillow](../../toys.md#the-white-and-blue-pillow). Leave a small toy by a baby with grasping stage 4 or higher. That baby can pick up the toy and throw it at the seated playmate. A hit ends the sit. The playmate can fall back, get angry and look at the thrower while getting up.

The house left a seated baby out of the search for a target. Even a toy that happened to hit the baby there could rebound without interrupting the sit.

## Who can throw

`GenerateNewGoal` and `AlpoSprite::HandleBabyCollisions` both search the room with `BabyMatch` (`0x453cd4–0x453d05`, `0x649492–0x6494c3`). A baby sitting on a pillow stays in that room. The periodic care check can start a search during a sit (`0x55abd4–0x55ac03`). If it selects a throw, the goal already names the toy and target. At priority 98 it waits behind the sit at 99. A smaller toy put down during the wait cannot replace the first choice.

## What ends the sit

The landing clears byte `+0x51ec` and `RunUpdate` restores it at the end of the update (`0x5ca1b5`, `0x5885c5`). An awake landing gives goal 18 at priority 99 (`0x5ca8a9`). State 32 gets the pillow from `+0x540c` (`0x5cab6d`). It leaves the ledge and chair or tub fields clear, so `GetShouldIDoHorizon` passes (`0x58cc57–0x58ccb0`).

That lets a hit start the [ordinary reaction](playmate-hit.md) at priority 100, clearing the sit and waiting goals. A splash of food can leave the baby upright. A sleeping baby or a baby already reacting stays out of it.

[Entry playback](../../../../web/babyz/entry-playback.mjs) checks both the chosen playmate and the baby actually hit. [Generated playmates](../../../../tests/babyz/idle-goal.test.mjs) cover the choice, a lift before release, the fall and a splash. [Installed comparisons](../../../../tests/babyz/test_installed_goal_manager.py) check the original instructions. The order of hits on overlapping babies has not been compared in a running original room.
