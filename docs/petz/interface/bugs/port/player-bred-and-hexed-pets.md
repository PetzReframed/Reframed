# Bred and hexed pets failed to load or draw in Petz Player

[Petz Player](../../petz-player.md)

The preview model and shared paintball geometry restricted `[Paint Ballz]` size percentages to `0` through `100` and capped clipped marking extents at `128` pixels before clamping. Native `PaintBallInfo::Parse` (`0x474230`) accepts any signed 32-bit integer percentage, and breeding copies those records into offspring definitions. `PaintBall::Prepare` (`0x474640`) and `PaintBall::Place` (`0x4748d0`) pass the resulting rectangle to `Surface::DrawCircle` (`0x467500`), which culls nonpositive extents at most one pixel wide and clamps larger circles to `128 - fuzz` around the rectangle midpoint before parent clipping (`0x466920`).

Both [assets.py](../../../../../server/petz/assets.py) and [preview-model.js](../../../../../web/petz/editor/preview-model.js) now accept any signed 32-bit `[Paint Ballz]` size percentage. [paintball-geometry.js](../../../../../web/shared/paintball-geometry.js) and [ball-surface.js](../../../../../web/shared/ball-surface.js) apply the native signed sizing, culling and midpoint recentering before parent clipping.

Hexed pets could also raise unhandled drawing errors after the preview worker entered its draw phase, which reported a generic markings and hex-file failure:

- `[Add Ball]` rows with negative or custom body areas (such as `-1`), inactive attachment groups (such as `-1` or `1..15`), omitted trailing columns, negative diameters below `-1`, active children attached to inactive parents (`0x470a5f`), or `[Project Ball]` rules referencing inactive groups failed during pass or attachment preparation.
- Adult and juvenile definitions with different `[Add Ball]` counts failed in [texture-body.js](../../../../../web/petz/texture-body.js) when juvenile `[Project Ball]` or `[Thin/Fat]` rows referenced juvenile-only added balls (`0x473d90`).
- Multi-colour shaded coats and heavily spotted definitions exceeded the 64-remap and 512-marking preview limits.
- Hexed `[Linez]` rows with omitted trailing columns (`0x472a80`), negative tapered widths, hidden outline modes outside `-2..1` (`0x4684a0`), or omitted endpoints (`0x47122c`), `[Texture List]` rows with commas, `END` terminators or remap modes outside `0`, `1` and `10..149` (`0x46dfc0`), out-of-range texture or ball references cleared by `0x46e5e0`, custom breed modules without a 256-colour 8-bit portrait bitmap, and saved-appearance edits in [saved-appearance.js](../../../../../web/petz/editor/saved-appearance.js) and [lnz-fields.js](../../../../../web/petz/editor/lnz-fields.js) on definitions with `//` comments, blank-line notes or repeated section headers could also reject valid saves.

Petz Player enables loose LNZ normalization in [render.js](../../../../../web/petz/player/render.js) and [hex.js](../../../../../web/petz/player/hex.js) and falls back to the game's 256-colour palette when a custom breed module has no full 8-bit palette bitmap.

Regression coverage in [native-clipped-circle.test.mjs](../../../../../tests/petz/native-clipped-circle.test.mjs), [pet-editor-preview-model.test.mjs](../../../../../tests/petz/pet-editor-preview-model.test.mjs), [petz-player.test.mjs](../../../../../tests/petz/petz-player.test.mjs), [renderer.test.js](../../../../../tests/petz/renderer.test.js) and [test_assets.py](../../../../../tests/petz/test_assets.py) checks oversized and negative paint percentages against the native circle routines and exercises hexed pet preparation and pose drawing.
