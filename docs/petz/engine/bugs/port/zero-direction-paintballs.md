# Zero-direction paintballs were omitted on pets, clothes and 3D toys

Unprojected `[Paint Ballz]` markings authored at direction `0, 0, 0` (such as
centered pupils and eyeshines on addball 3D doll toys, hexed pets and custom
clothes created for PetzA) did not appear in the port.

In the unpatched original executable (`474495..4744d3`), normalizing `(0, 0, 0)`
divides by zero and stores `-NaN` (`0xfff8000000000000`). During preparation
(`474640`), `FISTP` converts `NaN` to the signed integer indefinite sentinel
`-2147483648` (`0x80000000`), placing unprojected markings far outside the
parent ball. PetzA patches `PaintBallInfo` parsing in Petz 4 so `0, 0, 0`
remains a zero vector, whereas Petz 5's `474640` also divides by the vector
norm during offset calculation. In addition, the loose preview and Image Maker
parsers skipped zero-length paintball rows.

[`createNativeLnzLinesPaint`](../../../../../web/petz/native-lnz-lines-paint.js)
now preserves finite zero coordinates when all three doubles parse as zero,
while failed token extractions and opposed age-interpolation normals in
[`normalizedDirection`](../../../../../web/petz/paintball-direction.js) still
produce `NaN`. [`writeNativePaintOffsets`](../../../../../web/petz/native-ballz-paint.js),
[`browser-scene-display-list-compiler.js`](../../../../../web/petz/browser-scene-display-list-compiler.js),
[`preparePaintballFrames`](../../../../../web/shared/paintball-geometry.js),
[`texture-body.js`](../../../../../web/petz/texture-body.js),
[`preview-model.js`](../../../../../web/petz/editor/preview-model.js) and
[`clothes.js`](../../../../../web/petz/image/clothes.js) place finite
zero-direction unprojected markings at `(0, 0, 0)` on the parent ball and cull
projected `z >= 0` horizon markings.

[`native-lnz-lines-paint.test.mjs`](../../../../../tests/petz/native-lnz-lines-paint.test.mjs),
[`native-ballz-paint.test.mjs`](../../../../../tests/petz/native-ballz-paint.test.mjs)
and [`test_native_lnz_lines_paint.py`](../../../../../tests/petz/test_native_lnz_lines_paint.py)
verify authored `0, 0, 0` preservation, centered unprojected placement, failed
stream defaults and opposed age-normal culling.
