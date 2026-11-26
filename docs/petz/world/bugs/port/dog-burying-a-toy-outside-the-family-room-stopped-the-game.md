# A dog burying a toy on the Beach or in the Back Yard stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A dog burying a toy on the Beach or in the Back Yard stopped the game, because the port's drop-target Host dispatch knew only the Case, Lair, Treasure Chest and basket Hosts, not a hole. This page gives the failure and its cause.

Port bug, fixed: the drop-target Host
dispatch knew only the Case, Lair, Treasure Chest and `Sprite_Bask` Hosts, so
a dog burying a toy on the Beach or in the Back Yard stopped the game with
"Native basket helpers require invokeUnknownNativeBasketHostVirtual."
