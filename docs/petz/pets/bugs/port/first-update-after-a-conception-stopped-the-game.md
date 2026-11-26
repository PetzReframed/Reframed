# The first world update after a conception stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Before the Hart Host had a production route in the world update, the first world update after a conception stopped the game, so a pair that conceived in ordinary play stopped it at once. This page gives the failure and its cause; the route is described in [The Hart's world update](../../breeding-and-litters.md#the-harts-world-update).

An earlier port had no production route for the Hart Host. The first world update
after a conception stopped the game with "Native shared world routing requires
registered native update owner (root EXE:5bb3d8, host 5bb3a4, phase 0)". This
was found in a cat-pair browser soak, worker runtime, update 2473. The Hart is
the announcement a conception makes, not a courtship sprite. So a pair that
conceived in ordinary play stopped the game at once.
