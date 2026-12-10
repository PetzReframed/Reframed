# A texture number past a pet's texture list stopped the game

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

Taking out a hand-edited pet whose ball or paint ball names a texture number past its texture list stopped the game with an error. This page gives the cause, the port's choice and the checks that verify it.

After a pet's appearance is read, the texture fixup (`46e5e0`) looks at the texture number of every ball and paint
ball. Where the texture vector's slot for that number holds no texture, the number becomes -1 and the ball is drawn
without a texture. The original reads the slot directly and does not compare the number with the count of textures.
A number past the vector's allocation therefore reads whatever lies behind it, which is not defined.

The port stopped the load with an error at such a number, and the game with it. `web/petz/native-lnz-added-balls.js`
now treats a number past the vector's slots as a missing texture: the number becomes -1, as for an empty slot. This is
a choice of the port for a case the original leaves undefined.

Covered by `tests/petz/native-lnz-added-balls.test.mjs` (a ball that names slot 4 of a four-slot vector) and
`tests/petz/native-lnz-ball-info.test.mjs` (a Ballz Info row with texture 9). Verification limits: the pet of the
report was not available, so the fix was not tried on it. What the original shows for such a pet was not observed.
