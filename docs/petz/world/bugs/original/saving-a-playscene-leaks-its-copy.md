# Saving a playscene leaks its serialized copy

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Each save of a playscene in the original Editor loses its whole serialized buffer, and leaving the Editor loses the buffer of its wizard state. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The Editor's save `0x10010550` serializes the scene into an MSVCIRT
`ostrstream` and takes its buffer with `strstreambuf::str`, which clears the
buffer's owned flag. The original never calls `freeze(0)`, so the stream's
destructor skips the free and every save loses the whole serialized buffer
(at least the 50,000-byte growth increment). Leaving the Editor
(`0x1000ca80`) does the same with the wizard state it records through
SetInstData: every exit after editing loses that buffer.

[The save](../../../../../web/petz/native-editor-save.js)
releases the buffer after writing it. File bytes, write order and messages are
unchanged.

[Regression tests](../../../../../tests/petz/native-editor-save.test.mjs)
save a playscene and require zero remaining allocations; the
[source check](../../../../../tests/petz/test_native_editor_save.py)
pins the complete body. The MSVCIRT behaviour was read from the system x86
`msvcirt.dll` (`str` at `0x9ae0`, destructor at `0x9700`), not the 2002
redistributable. The correction changes resource ownership only; playscene,
`.pet`, `.dog` and `.cat` formats are unchanged.

[Leaving the Editor](../../../../../web/petz/native-editor-open.js)
also releases its buffer after the four registry writes. Values and write
order are unchanged.
[Its tests](../../../../../tests/petz/native-editor-open.test.mjs)
require zero remaining allocations after the state save;
`tests/petz/test_native_editor_open.py` pins `0x1000ca80` and the absence of
`freeze(0)`.
