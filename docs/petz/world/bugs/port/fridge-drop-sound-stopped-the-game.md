# A toy put into the fridge by hand stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A toy put into the fridge by hand stopped the game, because the port handed the drop sound a stand-in for the 20-byte sound handle in the original's frame. This page gives the failure, its cause and the fix.

- **The fridge's drop sound:** a toy put into the fridge by hand (cabinet A has
  the drop-sound byte `+3ca4`) stopped with "Native runtime memory requires
  owned allocation". MoveAlpoInside handed PlaySoundIndex `4a8c90` a JS
  stand-in, not the 20-byte sound handle in its own frame (`4dff3f`
  `lea [esp+2c]`).
