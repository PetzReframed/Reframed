# A painted cat picking up the Paint Brush stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A cat that had been painted and then picked up the Paint Brush stopped the game, because the toy update dispatcher answered neither of the two slots the Brush asks of a breed table. This page gives the failure and its cause.

The
Brush's port asks the pet's `+68` and `+18c(2)` through the toy update dispatcher, which answered neither
for a breed table, so an imported saved male cat that picked up the Brush after
being painted stopped the game with "Native toy update requires
invokeUnknownNativeToyUpdateVirtual (slot0x68, Catz/B+W Shorthair.cat:rva0x3b70)".
