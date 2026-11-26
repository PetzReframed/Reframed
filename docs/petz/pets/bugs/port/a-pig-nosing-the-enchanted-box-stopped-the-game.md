# A pig nosing the Enchanted Box stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A pig nosing the Enchanted Box stopped the game, because the port's action-state dispatcher did not answer the box's SetSpeed and SetAngle, nor those of the picture frames, More garments and dirt. This page gives the failure and its cause.

The action-state dispatcher
(`web/petz/native-pet-state-action.js`) answered the two slots for the Mouse, the
Family Room toys (the Flat garments among them), the adoption balls, five
starter toys and the utility sprites, but not for the boxes. A pig nosing the
Enchanted Box therefore stopped the game with "Native
Pet action state requires invokeUnknownNativePetActionStateVirtual (slot0x280,
Toyz/Enchanted Box.toy:rva0x65a8)". The five picture frames (Sprite_Pict), the
More garments (Sprite_Clot_More `5adcac`) and Sprite_Dirt (`5aeec0`) were
missing too, and so was Sprite_Dirt's `+274`, AlpoSprite::SetUsed `4a88f0`.
