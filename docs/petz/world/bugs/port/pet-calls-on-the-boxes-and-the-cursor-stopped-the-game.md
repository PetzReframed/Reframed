# Pet calls on the Enchanted Box, Haunted Box and cursor stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The Enchanted Box, the Haunted Box and the cursor keep the shared Alpo bodies that pet-side callers read; calls to them were among the stops that a static sweep and the scene soak found and fixed. This page lists the slots and the original routines.

- The Enchanted Box, Haunted Box and CursorSprite (`5b64c8`) keep the shared
  Alpo bodies that pet-side callers read (`+18c` `4206c0`, `+214` `420940`,
  `+240` `4b2670`, `+27c` `420b50`, `+fc`/`+104` `47f200`/`47f3a0`, `+28`
  `420c10`, `+3c` `4a8180`, `+10c` `47f510`, `+44`/`+48` `420840`/`4207b0`);
  the boxes' `+274` is `RET 4`.
