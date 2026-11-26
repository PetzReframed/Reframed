# Catch smokes outlive their scarab

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Scarab's destructor does not delete the catch smoke it keeps, so the smokes of a round's last scarabs stay in Arabia after the game until the room is left. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the bytes.* A caught scarab starts a `Sprite_ScarabSmoke` and
keeps it at `+3c74` (`587940`); showing the scarab again deletes it
(`587870`), but `Sprite_Scarab`'s destructor (`587600`) does not. The smokes of
the last scarabs of a round therefore stay in Arabia after the game ends,
hosted by the Area, until the room is left.
