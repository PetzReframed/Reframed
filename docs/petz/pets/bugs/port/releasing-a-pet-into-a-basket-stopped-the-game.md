# Releasing a pet into a basket stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A pet released a little low over a basket stopped the game, because the dropped states did not route the pet's own `+38` (SetDrawPoint), which basket types 2 and 3 call. This page gives the failure, its cause and the run that reached it.

Port bug, fixed: the dropped states did not route
the pet's own `+38` (AlpoSprite::SetDrawPoint, `4a80a0`), which only types 2
and 3 call, so such a release stopped the game with "Native bounce docking
requires invokeUnknownNativeBounceDockVirtual". In the run that reached it
(the saved male cat, age 33, released a little low: type 2, mode 1) State 17
was followed by State 41 after 13 updates, with goal 45 at 100, and State 40
after 24 (`tests/petz/native-pet-interaction-branches-original.test.mjs`, both
Wicker Basket tests).
