# A pet taking a Mouse from the hand stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A pet that took a Mouse the player was holding stopped the game, because the port's scene membership did not run the Mouse's own Removed and Added bodies. This page gives the failure, its cause, the fix and the checks that verify it.

A player report (worker runtime, Back Yard, update 7756, mouse button down)
stopped the game with "Native scene membership requires
notifyNativeActorSceneMembership". Its stack runs from a pet state through
the pickup attachment's AttachSprite to Oberon::MoveAlpoToHost and the
scene removal. The screenshot shows a puppy with a Mouse in its mouth.

Before the fix `tests/petz/native-pet-takes-held-mouse.test.mjs`
stopped with the reported message and the same stack from AttachSprite down.

- The port's scene membership ran these bodies for the pets and the other
  classes listed under the held scene temporary in
  [Scene travel](../../scene-travel.md#scene-travel-go-to-1), but
  not for the Mouse. So a Mouse with a holder reached the "held reference"
  boundary. MouseSprite is now in that list (`web/petz/native-scene-membership.js`):
  the pet takes the Mouse out of the hand and carries it, and no event is
  posted.
