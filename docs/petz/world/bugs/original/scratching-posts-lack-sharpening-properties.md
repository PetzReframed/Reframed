# Scratching posts lack sharpening properties and approach geometry

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original scratching posts lack the property that the claw-sharpening search requires and the boundary that the scratching plan approaches, so they are never chosen and a direct choice aborts. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Both Burlap and Wool Scratching Posts are excluded from the original claw
sharpening selector. If selected directly, their missing approach boundary
also makes the scratching plan abort before movement.

- **Original properties:** Alpo construction initializes 37 adjective slots
  to -1. Both Post modules' complete 257-byte property bodies at `10001110`
  write indices 2, 6, 7, 8, 9, 10, 19, 23, 24 and 26, but omit 35.
  FindSharpenableToy (`574000`) requires adjective 35 to reach 50 or 90.
- **Original geometry:** both modules inherit `+1ac` (`4ad580`, RET 4) and
  `+2e8` (`4098f0`, RET), leaving Alpo `+3678` null. Plan 78 rejects that
  missing boundary before choosing its approach side (`56753e..567580`).
- **Correction:** `native-family-room-toy-initialization.js` changes only an
  unset post value (-1) to 100, including restored old posts. This chosen
  correction satisfies both original thresholds (50/90); it is not a recovered
  original Post value. Other saved values and the six original random draws
  remain unchanged. An owned
  boundary `[left, top, right, top + 1]`, with flags 0/1, follows the post's
  drawn bounds through FixRects. It supplies the plan's approach geometry
  without registering a walkable surface in the Area. Existing Alpo teardown
  retires it and invalidates weak references. This geometry is an explicit
  correction, not a recovered Post method.

`tests/petz/test_native_scratching_post_sharpenability.py` pins the original
instructions. `tests/petz/native-scratching-post.test.mjs` covers property repair,
preserved custom values, moving bounds, ownership and allocation failure.
Original-resource tests select both posts through the native selector and
pass actual Host save/load and final retirement. Both browser runtimes pass
real Case use, moving boundaries, exact restoration and zero-owner Close.

Both posts reach Plan 78 phase 9 and execute the original scratching child
action 253 through requested action 419. A controlled setup with competing
toys returned through native Case admission also proves Burlap's successful
action completion and Plan 78 terminal callback at update 457. Wool reaches
scratching in a consistent 1,024 x 768 fixture, but does not complete within
2,400 updates. Original periodic perception can supersede a selected goal;
this alone is not a defect. Separate isolated production playback completes
CAT 316 with leaf 253, cue 9 and native sound calls.

These tests establish the corrected eligibility and approach geometry, plus
selected scratching mechanics. Wool completion, audible output, need changes
and autonomous use remain open. See [testing](../../../testing/toy-families.md#scratching-post-selection-and-restoration)
for the individual observations and persistence coverage.
