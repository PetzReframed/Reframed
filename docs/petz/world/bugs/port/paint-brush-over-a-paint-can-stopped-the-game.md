# A Paint Brush released over a Paint Can stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A Paint Brush released over a Paint Can stopped the game, because the shared toy route had no entry for the slot the can's drop test asks of the dropped toy. This page gives the failure, its cause and the fix.

- **The Paint Brush over a Paint Can:** a brush released over a Paint Can,
  anywhere, stopped with "Native toy update requires
  invokeUnknownNativeToyUpdateVirtual (slot0x150, Toyz/Paint
  Can.toy:rva0x356c)". The can's GetDropTest asks the dropped toy its `+150`.
  That slot is AlpoSprite `4205e0` (byte `+365f`) in every toy class, and the
  shared toy route had no entry for it.
