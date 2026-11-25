# A walking crab past the left screen edge stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A Hermit Crab walking partly or wholly past the left screen edge stopped the game, because the port kept a reused frame slot typed as a pointer when the crab stored its negative centre point there. This page gives the failure, its cause, the fix and the checks that verify it.

**Port fix: a walking crab past the left screen edge.** The walk keeps the
listing's Match (a table pointer) and, later in the same tick, the crab's
centre point in the same frame slot (`0x24`). A crab partly or wholly past the
left edge has a negative centre x. The port kept that slot typed as a pointer,
so storing the point stopped the game with an "unsigned DWORD" error. The step
(`move` in `web/petz/native-sprite-crab.js`) releases the slot's pointer view
once the listing is done, so the original's reuse of the stack bytes runs as
before and an off-screen crab heads for the screen centre.
`tests/petz/native-toy-boomerang-crab.test.mjs` walks a crab partly and wholly past
the left edge.
