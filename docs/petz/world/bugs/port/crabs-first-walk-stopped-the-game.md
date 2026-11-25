# A crab's first walk stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A Hermit Crab's first walk stopped the game, because the crab compared the Match table it lists the Area with by object identity, which the port's heap does not keep. This page gives the failure, its cause and the fix.

The walking crab compared the Match table it
lists the Area with by object identity, but the heap returns the first object
stored for that address, so the first walk stopped the game. It compares by
address.
