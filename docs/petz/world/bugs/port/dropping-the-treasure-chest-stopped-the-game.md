# Dropping the Treasure Chest stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The first drop of the Treasure Chest in the South Seas stopped the game, because the ship's `+1bc` was not routed for the drop-target search. This page gives the failure, its cause and the fix.

The
first drop stopped the game. The ship's `+1bc` (`Sprite_Ship` root `4640`, an
import of `AlpoSprite::GetIsInside` `4a7bb0`) was not routed for the drop-target
search; it is.
