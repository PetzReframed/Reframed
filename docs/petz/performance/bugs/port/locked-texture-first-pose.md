# An already locked texture could leave a pose without its pixels

[Documentation](../../../../README.md) | [Performance](../../README.md) | [Bugs](../../README.md#bugs)

When a pet's first captured pose used a texture that was already
locked, the drawing replica could have its handle but lack the
pointer to its pixels. The worker would have to request that pointer
or leave the draw to the game thread.

A [nested lock](../../../../../web/petz/native-raw-memory.js)
increments the count at +0c and returns the existing pointer at +04.
It does not call the platform to lock the handle at +18 again.
[Pose capture](../../../../../web/petz/browser-ballz-pose-source.js)
now follows the handle first, then the pixel pointer when the lock
count is positive. A pointer to a block already known to the worker
can reuse that block even above the speculative copy limit.

The [capture test](../../../../../tests/petz/browser-ballz-pose-source-ownership.test.mjs)
starts with the source and a variant locked. It checks that each
pointer resolves to the same block as its handle and that each block
is sent once. Unknown handles still wait for the game to lock them.
