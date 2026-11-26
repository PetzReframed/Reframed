# A Coal Bag taken back out of a cabinet stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A Coal Bag taken back out of a Kitchen cabinet stopped the game, because the shared toy route had the cabinet's sound slot but not its FixRects. This page gives the failure, its cause and the fix.

- **A Coal Bag taken back out of a cabinet:** this stopped with "Native toy
  update requires invokeUnknownNativeToyUpdateVirtual (slot0x1ac,
  Area/Kitchen.env:rva0x61c0)". The bag's Host `+2c` ends in AlpoSprite
  `4a7e00`, which calls its parent's `+1ac` FixRects(1). The Coal Bag module
  makes that call through the shared toy route, which had the cabinet's `+2a8`
  but not its FixRects `4e0140`.
