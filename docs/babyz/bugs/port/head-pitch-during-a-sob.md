# A sob played without the nod

A baby could switch to a sob without tilting its head. The [cry plan](../../../../web/babyz/entry-playback.mjs) remembered that it had aimed, but sent no target to the [head controller](../../../../web/babyz/look.mjs).

The original calls `SetAimTarget` on controller 4, the head's pitch. The argument 20 is the target. During step 5, sounds 105 and 107 repeat the request. A different sound in the same step sets a target of zero once. The controller advances at its existing rate.

The [installed comparison](../../../../tests/babyz/test_installed_goal_manager.py) checks both calls. The [plan test](../../../../tests/babyz/goal-manager.test.mjs) changes the voice during a sob, and the [live pose fixture](../../../../tests/babyz/idle-goal.test.mjs) checks that the request reaches the look listener.
