# A cat catching the Mouse while pouncing stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

When a cat caught the Family Room Mouse while pouncing (State 32), the game stopped, because the port's bounce-dock router did not route the caught Mouse's `+274`. The hand-feeding check found it; this page gives the failure, its cause, the fix and its tests.

**Port defect found by this check (fixed).** In 2 of about 30 runs
(both `--runtime main`) the cat caught the Family Room Mouse while pouncing
(State 32). The game then stopped with "Native bounce docking requires
invokeUnknownNativeBounceDockVirtual". State 32's exit calls the caught
target's `+274` (`native-pet-state-pouncing.js`). The bounce-dock router
(`native-pet-state-bounce-dock.js`) routed `+274` only for toy, ball and
starter-toy tables, not for the MouseSprite table `5b7124`. In the original
EXE, MouseSprite's `+274`, `+220` and `+2a8` are Alpo SetUsed `4a88f0`,
SetHolder `4a86e0` and the `ret 8` sound event `519180`, the same as the Pet
tables. The router now sends those three Mouse slots to the same bodies.
`test_native_pet_pouncing_use.py` pins the Mouse table's three slots, and
`native-pet-state-bounce-dock.test.mjs` covers the routing.
