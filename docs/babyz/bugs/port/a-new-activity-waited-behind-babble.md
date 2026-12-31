# A baby kept babbling after choosing a toy

A baby could look around, choose a toy and keep babbling for several seconds before moving toward it. An ordinary sleep request could also wait behind the babble.

The queue put equal priorities in arrival order without applying the baby's priority changes. It now checks for a duplicate, adjusts ordinary priorities, and compares the same goal and primary sprite again before replacing a lower request. Repeating the request for the same toy keeps the first action when both requests finish at the same priority.

The [queue tests](../../../../tests/babyz/goal-manager.test.mjs) check the change of priority, including a toy picked up by the player. The [room checks](../../../../tests/babyz/idle-goal.test.mjs) follow a baby from looking around through picking up the toy. The [original instruction check](../../../../tests/babyz/check_installed_action_scheduler.py) covers both duplicate checks and the investigation exception.
