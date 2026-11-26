# Go To out of the Nursery after a birth stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The previous-scene global had no port, so Go To out of the Nursery after a birth stopped the game in MovePetz. This page gives the failure and its cause.

- `66a840` (g_Oberon `+30`, the previous scene) had no port, so Go To out of
  the Nursery after a birth stopped in MovePetz (`4af86f`).
