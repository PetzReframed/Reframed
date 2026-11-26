# Dropping a Catnip Plant outdoors stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Dropping a Catnip Plant anywhere outside the Family Room stopped the game, because the toy dispatcher had no route for the speed its drop sound asks. This page gives the failure, its cause, the fix and the checks that verify it.

**Dropping it outdoors (fixed).** The Foley (`10001220`) asks the
plant's speed (`+27c`, AlpoSprite `420b50`) when a drop lands where the Area
type (`+b8`) is not 3, which is everywhere outside the Family Room. The toy
dispatcher had no route for it, so dropping a Catnip Plant in the Back Yard
or any scene stopped the game. Evidence:
`tests/petz/native-catnip-construction.test.mjs`; the vase-flowers browser check
drops one on the Back Yard lawn in both runtimes.
