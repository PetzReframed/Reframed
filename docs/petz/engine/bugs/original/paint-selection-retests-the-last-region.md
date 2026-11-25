# Paint selection repeatedly tests the last paint region

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

When the last paint region of a body ball misses the pointer, the original keeps testing that same region, so the earlier paint regions can never be selected. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Original `Ballz::HitColorGroupTest` (`Petz 5.exe`
`0x4580c0..0x4582e1`) selects a body ball, then searches its PaintBall regions
from front to back. When the last region misses the pointer, the loop decrements
its remaining count but keeps the same region offset. It tests that last region
again until the count reaches zero and falls back to the ball's base colour
group. Earlier regions cannot be selected through this loop.

The executable computes the final row's `0x90`-byte offset at
`0x45812a..0x458143` and stores it at `[esp+0x1c]`. The miss branch at
`0x458294..0x4582ab` decrements only `[esp+0x4c]`, reloads the unchanged offset
and returns to the row test. The complete body and this back edge are pinned by
[original-source tests](../../../../../tests/petz/test_native_ballz_color.py).

[Colour-region selection](../../../../../web/petz/native-ballz-color.js)
now moves back one `0x90`-byte row after a miss. It preserves frontmost-region
priority, original geometry and rotations, half-open region bounds and the base
group fallback. [Heap-backed regressions](../../../../../tests/petz/native-ballz-color.test.mjs)
cover a missed final row followed by a matching earlier row, overlapping rows,
the base fallback and points outside the body ball.

This establishes the original function defect and its component correction.
An interactive reproduction in the original game and complete browser Paint
Can/Brush acceptance remain unverified. No `.pet`, `.dog` or `.cat` layout changes
are involved.
