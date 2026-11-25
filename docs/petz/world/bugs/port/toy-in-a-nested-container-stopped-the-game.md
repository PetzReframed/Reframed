# A toy entering a container inside another container stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The port routed a container's parent FixRects only for a few classes, so a toy entering or leaving a container that stood in another toy container, or a pet or Mouse in a Lair or Heart gaining or losing a child, stopped the game. This page gives the failure, its cause, the fix and the checks that verify it.

In an earlier
port only the Case, Door, adoption sprites, Kitchen cabinet, Wagon and
pets were routed, so a toy entering or leaving a container that stood in
another toy container (a Treasure Chest, basket, Surprise present or Circus
Cannon), or a pet or Mouse inside a Lair or Heart gaining or losing a child,
stopped the game with "Native scene membership requires
invokeNativeSceneChildVirtual". A container on the Circus Wagon shelves and a
container held by the cursor were never affected: the cursor's grab is a
reference (`SetGrabbing` `4a86e0`), so a held container stays in its Area.
The Basket and Surprise drop tests refuse a drop unless they stand in an Area,
so the Treasure Chest is the likeliest real nesting; which nestings happen in
play is not confirmed. Tests: `tests/petz/native-nested-container-fixrects.test.mjs`,
`tests/petz/test_native_nested_container_fixrects.py` (needs `PETZ_GAME_DIR`).
