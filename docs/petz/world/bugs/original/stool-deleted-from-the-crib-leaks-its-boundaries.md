# Deleting a Stool after moving it to Crib leaks its boundaries

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

When a Short or Tall Stool is moved to the Crib and then deleted, the original destroys it without removing its two boundaries, which leak 98 bytes. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Short and Tall Stool admission routine (`4a4150`) creates two
48-byte Boundary objects, each with a one-byte empty vector, and registers
them with its parent Area. During Circus shelf teardown, Host `4c0620` calls
its children's removal virtual `+6c(1)`. Alpo `4a85e0` moves a flagged child to
`Crib` through `4ced30` and `4cdf00` before setting its deleted byte at
`4a8613`. Stool admission creates another pair of boundaries in Crib.

Deferred Stool destruction publishes the ToySprite base tables before Alpo
destruction, bypassing Stool's boundary removal routine (`4a4270`). The original
module destructor `10001200` releases its texture at `+3c60` but not the
boundaries at `+3c68/+3c6c`. Crib's reference-head deleting thunk
`4cd1f0 → 4cd320 → 4ad5d0` reaches base Area destruction, which frees the ledge
pointer vector at `4ad735` without deleting its elements. The two boundaries
and their empty vectors therefore leak **98 bytes**. This differs from
DownloadArea destruction (`4aff4e..4aff65`), which deletes each registered
ledge before freeing the Area.

`web/petz/native-sprite-stool.js` and `web/petz/native-family-room-toy-destruction.js`
retire Short and Tall Stool boundaries before publishing the base tables.
Cleanup deletes only tokens still registered in the actual parent Area's
live ledge vector. It skips absent entries and an already-retired vector,
avoiding a second deletion after DownloadArea cleanup. Stool behavior,
placement and original save formats are unchanged.

`tests/petz/native-stool-deletion.test.mjs` exercises actual deleting dispatch for
both Stool sizes; the Stool component tests cover registered and retired
ownership. The leak was first seen in a Circus browser run, where an allocation trace
accounted for all four allocations. With the correction, shelf
rearrangement through the page, all five saved rows, exit and re-entry and a refresh pass
on both runtimes, and both complete
native Close with all tracked owners zero. This
is bounded Circus persistence and teardown coverage, not every Stool gameplay
interaction.
