# A pet playing with a plush toy stops the game

A Catz, Dogz or Parrot Plush can start a pet action that stops the runtime with
an unknown `ssBringProp` owner virtual. That name belongs to the last fallback
in the routing chain, not the behavior being performed. Dogs reach slot `0x6d8`
and cats reach `0x6d4` from phases 8 and 12 of the plush plan. The later phase also
reads trait slot `0x414`, which was missing from that route.

The [follow-plan owner router](../../../../../web/petz/native-plan-follow-sprite.js)
now reaches the existing pet action implementation and trait lookup. The
[action helper](../../../../../web/petz/native-plan-run-around.js) implements both
original entry points, `4f4ce0` for cats and `4f4dc0` for dogs. They preserve the
flag, stack reset, target references and state transition order, differing only
in the species action selector. The
[general plan dispatcher](../../../../../web/petz/native-pet-goal-dispatch.js)
uses the same route for downloaded Metascript actions.

The [routing regression](../../../../../tests/petz/native-plush-action-routing.test.mjs)
reproduces the failure without a plush owner override, covers all three plush
modules with cats and dogs, checks suspension during the state transition, and
checks a verified Scottie module table when original assets are available.
The [native byte evidence](../../../../../tests/petz/test_native_plan_batch_a.py)
pins both original action bodies and their virtual slots. State-transition and
action-selection boundaries are controlled in these focused checks. They do not
establish full browser gameplay, saved-game recovery or launch behavior.
