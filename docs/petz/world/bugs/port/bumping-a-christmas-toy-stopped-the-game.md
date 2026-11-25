# Bumping a Christmas toy stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A pet bumping an Ornament Box, or an Auto-Rolling Ball hitting one, stopped the game, because the port had no handler for the Christmas toys' `+274`. This page gives the cause and the original body the port now routes them to.

A game stop reached an unhandled Ornament Box `+274` from the pet bump caller, and the same through an
Auto-Rolling Ball collision: the original Ball collision body calls the target's `+274` with the Ball as source
(`100023fe` or `10002423`). All five canonical roots (the Tree, both boxes and their decorations) inherit ToySprite
SetUsed `4a88f0`, and the port now routes them to that implementation. The original artwork has no `UsedA` group,
so this path clears the holder with the source actor and plays foley only at speed 30 or above; it dispenses no
decoration and does not change a box's contents. This was a missing handler of the port, not a defect of the
original.
