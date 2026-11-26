# A hat off the pet always wears its dog version

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A hat, bow, beard or knife on the cursor or on the floor is always dressed from its dog branch in the original, even when it was just taken off a cat. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified from the bytes.* `Sprite_Clot_More::InitToy` (`4971c0`) dresses its
one-ball `Clothes` model with the first ClothingInfo of the Clot's `+8`
vector, which `InitClot` fills from the `.clz` text's species 2 (`#2 ; Dog`)
branch. A hat, bow, beard or knife on the cursor or the floor therefore shows
the dog version, even when it was just taken off a cat. The model's LnZ is not
a pet's, so its first added ball sits on the model's only ball with no offset.
