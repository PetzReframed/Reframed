# Drawing a caught Mouse stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

While a cat held a caught Mouse, the game stopped, because the port's `+70` router of Ballz drawing did not know the MouseSprite table. This page gives the failure, its cause, the fix and its tests.

**Port defect: drawing a caught Mouse (fixed).** While a cat held
the caught Mouse, the game stopped with "Native Ballz drawing requires
invokeNativeBallzDrawingVirtual for EXE table 5b7124 slot 70". The Ballz loop
calls `+70` on objects held in a ball. MouseSprite's `+70` is XSprite::DrawStacked
`48d230` (calling `+74` with `+140` twice), the same as the Pet tables, and its
`+74` is MouseSprite::Draw `4cbdc0`. The `+70` router now sends the Mouse table
down the existing DrawStacked-then-`+74` branch.
`tests/petz/native-ballz-held-mouse-drawing.test.mjs` covers it. A browser carry of a
caught Mouse after the fix has not been run.
