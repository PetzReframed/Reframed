# The Editor's sound list leaks its selection buffer

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Editor allocates a buffer for the selected rows of a sound list on every click and never frees it. This page gives the evidence in the original program, the port's correction and the checks that verify it.

`1000f910` copies the selected rows of a sound
list into the sounds. It allocates PetzNew(4 × the selected count) for
LB_GETSELITEMS on every click and never frees it. The port frees it after the
rows are copied. This has no gameplay effect. Code:
[`native-editor-sounds.js`](../../../../../web/petz/native-editor-sounds.js).
Tests: `tests/petz/native-editor-sounds.test.mjs`, with byte pins in
`tests/petz/test_native_editor_sounds.py`.
