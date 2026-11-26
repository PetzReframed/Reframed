# A pig or bunny mother with a saved litter stopped the game after a restart

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

With the pig and bunny switch on, a pig or bunny mother coming back with her saved litter after a restart stopped the game, because the child's descriptor path was rebuilt from the species alone and named a breed file that had moved. This page gives the failure, its cause and the fix.

**Saved litters after a restart (port correction).** `4c9140`
rebuilds a dependent child's descriptor path from its species alone, as
`\Resource\Catz\<breed>.cat` or `\Resource\Dogz\<breed>.dog`, during child
registration `4d96ac` and the clone branch of the directory rescan. With the
switch on those two files have moved, so a saved kit's row named a path that
FindLoadInfo no longer lists. `463600` then returned null and `4d1590`
dereferenced it, which stopped the game as soon as a pig or bunny mother came
back with her litter. A litter was safe until the next
start, because a newborn's row is a copy of the live breed row. `rebuildPath`
in `native-pet-registry-offspring.js` sends the path through the same move
table. The rows are rebuilt at every start, so saved pets need no repair. The
original has no null check at this point either, and none was added.
