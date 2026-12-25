# Successful toy actions skipped the final reward

After a baby [brought a toy](../../autonomous-play.md#bringing-a-toy-to-a-playmate), later choices could differ even when the baby made the same trip and dropped the toy in the same spot.

A pickup ends with a draw at step 8 of plan 23 (`0x56faa9`). Play in hand takes its own draw in plan 27 (`0x5725fb`), even when the time limit rules out another repeat. Plan 16 takes one after the drop when gathering toys (`0x56e376`). Losing the toy and failing the plan skips that draw.

Plan 2 calls `HandleRewarded` on the target at step 16 (`0x5694e7`). For a toy this consumes one draw. [The plan](../../../../web/babyz/entry-playback.mjs) now makes that draw after the baby watches the toy at the player's hand or gestures to a playmate. Losing the toy on the way skips this step.

[The plan tests](../../../../tests/babyz/goal-manager.test.mjs) check the draws through pickup, play, gathering and both deliveries. The original comparisons cover [the call](../../../../tests/babyz/test_installed_toys.py) and [the reward's effect](../../../../tests/babyz/test_installed_event_search.py).
