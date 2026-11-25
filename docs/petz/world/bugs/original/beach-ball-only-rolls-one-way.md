# The Beach Ball only rolls one way

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Beach Ball clamps its direction sector with `max` instead of `min`, so nearly every direction selects the same rolling animation, and a ball rolling straight left indexes past its groups. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the code; the on-screen effect is inferred.* The Beach Ball
module picks its rolling animation from a table of eight `Used` groups,
indexed by speed level and one of four direction sectors. Its sector
computation, `ftol((π + direction) × 2 / π)`, is then clamped with `max(…, 3)`
instead of `min` (`cmp eax,3; jg` at `100016a1`, and again in RunUpdate at
`10001504`). Every direction therefore selects sector 3, the `UsedG`/`UsedH`
pair. Only a direction of exactly π, a ball rolling straight left, reaches
sector 4. That indexes past the eight groups into the module's filmstrip
prefix `Sprite_Ball_B2` and the `XDownload` string, which are not groups, so
that update pushes nothing. See
[Sprite_Chew, Sprite_Toss and the Beach Ball](../../toys.md#sprite_chew-sprite_toss-and-the-beach-ball).
