# XMemory line reading peeks past an unterminated final line

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The original `XMemory::fgets` looks at the byte after the end of its text before it tests the limit, so reading an unterminated last line goes one byte past the allocation. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Editor's `TXT/SOUNDS_AREA_EDITOR` resource ends with
`env_birdcalls09.wav` without a final newline. Its 11,246 bytes have SHA-256
`4929065b432de86b1435a90a84e37d2c059fcc75a984b3d1c511b6f0353bcefb`.
The normal text loader removes CR bytes and appends a NUL. In `XMemory::fgets`,
the read at `0x4915e7` inspects the next byte before the limit comparison at
`0x4915f3`; the newline branch has the same peek at `0x49160e`. Reading the last
line therefore accesses one byte beyond an exactly sized allocation. Whether
original Windows heap padding hides that access is not a valid memory contract.
The bounded Reframed reader exposed it during combined Editor startup.

[The line reader](../../../../../web/petz/native-memory-lines.js)
skips this lookahead only when the cursor reaches both the declared size and
the physical allocation end. It preserves the final sound entry, embedded NUL
handling, CR skipping and cursor updates. Truncated backing still fails;
allocated lookahead bytes beyond a shorter logical limit retain their original
behavior. No padding, replacement resource bytes or synthetic sounds are added.

[Runtime regressions](../../../../../tests/petz/native-sound-startup.test.mjs)
read all 250 lines of the checksum-verified Editor resource, including its final
bird-call path, and cover embedded NULs, CR lookahead and invalid short backing.
[Original evidence](../../../../../tests/petz/test_native_sound_startup.py)
pins the resource and instruction order. The correction removes an invalid
memory access; it changes no `.pet`, `.dog` or `.cat` layout.
