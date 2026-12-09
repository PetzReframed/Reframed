# Dropping a Christmas decoration stopped the game

The Christmas Tree could stop the game when it rejected an overlapping ornament or light. Its downward-ejection path reached an unhandled physics virtual on the decoration.

The tree's `10002310` routine sets speed to 50 or 30 according to the decoration's height, sets the angle to `pi/2`, and calls `+2c0` with force 1. The Tree, both decoration boxes, and their child decorations inherit Alpo's `DoPhysics` at `4a9ac0`. The toy update router omitted that inherited slot.

[The router](../../../../../web/petz/native-toy-update-virtuals.js) now sends those canonical Christmas toy tables to [the existing physics implementation](../../../../../web/petz/native-alpo-physics.js). Unknown tables still fail explicitly.

[Component regressions](../../../../../tests/petz/native-xmas-toy-use.test.mjs) construct real ornament and light actors, run the tree's ejection routine through the toy router, and verify entry into physics with the original speed and direction. They also check stack unwinding and rejection of copied table identities. [Original-file checks](../../../../../tests/petz/test_native_xmas_decorations.py) resolve `+2c0` in all five original tables to `4a9ac0`. These checks establish the dispatch fix, not a long-running browser gameplay result.
