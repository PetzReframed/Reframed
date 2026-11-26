# Pets in the Editor stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A pet in the playscene Editor could stop the game, because the Editor Area's region and climbable-wall slots were not routed, and leaving the Editor with pets out stopped it because the Horizon's pointer could not be named. This page gives the failure, its cause and the fix.

Port bugs,
fixed: those two slots were not routed, so a pet in the Editor
could stop the game; and leaving the Editor with pets out stopped the game
because the Horizon's published pointer resolved to its bare allocation, so
the deletion's pet events (+790) could not name the Horizon sprite. The
Horizon constructor's frame holds the sprite itself at the same address.

  Port bug, fixed: it was not routed, so a pet's bury goal in the
  Editor stopped the game.
