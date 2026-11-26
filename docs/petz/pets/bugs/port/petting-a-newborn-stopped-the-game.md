# Petting a newborn stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Petting a newborn stopped the game, because the port had taken the call HandlePetting makes for a newborn, Pet `+988`, for a sound, when it is `PetSprite::ILoveYouMom`. This page gives the failure and its cause; `ILoveYouMom` and its tests are described in [Petting through the shared world](../../petting-and-cursor.md#petting-through-the-shared-world).

Petting a newborn stopped the game (a kitten in
the Nursery): "Native petting requires mapAndPlayPetSound". When the pet is a
newborn (`+47c` GetIsNewborn, age 0..5), HandlePetting (`51eee4..51ef00`) calls
Pet `+988` with 0x22. The port had taken that call for a sound, but `+988` is
`PetSprite::ILoveYouMom` (`581840`) in all three Pet tables, and every shipped
breed table imports the same body. The sounds of the petting states are
`+820` (`MapAndPlayPetSound`, `56e230`), which is a different slot. Adult
petting never reaches the call, which is why adults could be petted.

Before the fix, `tests/petz/native-newborn-petting-original.test.mjs`
failed with the reported error.
