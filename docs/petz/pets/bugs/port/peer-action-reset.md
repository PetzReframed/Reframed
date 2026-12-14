# An interaction between pets could stop the game

[State 1](../../../../../web/petz/native-pet-state-action.js) stopped at
animation event 18. The original routine at `0x504629` checks whether the
target is a pet and reads its local state at `+0x3d04`. State 12 uses the
global state machine for its corresponding check.

When the other pet is in local state 1, the game resets its action stack,
suppresses the next automatic transition and requests action `0x1fe`.
Other targets keep their current actions. The [action tests](../../../../../tests/petz/native-pet-state-action.test.mjs)
cover both outcomes and the order of the calls.
