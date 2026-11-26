# Area backdrop allocations survive scene reload and destruction

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Area never releases its day, night and dusk backdrop bitmaps, neither when a room is reloaded nor when it is destroyed. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original DownloadArea loader `4b0390..4b04d1` replaces the owning day, night and dusk bitmap pointers at Area offsets `698`, `69c` and `6a0`. It does not retire previous owners. The complete base Area destructor `4ad5d0..4ad781`, DownloadArea destructor `4afee0..4b004a` and Area exit `4af3c0..4af5eb` also omit these owners. This loses each bitmap's pixels and retained resource-library reference when the Area is reloaded or destroyed.

[Reframed's backdrop ownership correction](../../../../../web/petz/native-area-backdrop-ownership.js) invokes the existing complete bitmap destructor before replacement and during final Area destruction. It clears each pointer only after successful retirement. [Focused regressions](../../../../../tests/petz/native-area-backdrop-ownership.test.mjs) verify real pixel and bitmap allocation cleanup, repeated reload without accumulation, repeated retirement, and retained failure prefixes. [Original executable evidence](../../../../../tests/petz/test_native_area_backdrop_ownership.py) pins the complete loader/destructors/exit and verifies the owning pointer writes and missing retirement accesses.

A matched offline Edge close audit drops from 197 allocations / 14,296,901 bytes to 179 allocations / 138,941 bytes: six pixel buffers, six bitmap objects and six retained library owners are reclaimed. Both runs complete confirmation, native cleanup and CRT shutdown without gameplay requests. This matched measurement isolates the backdrop correction. The current bounded phase-2 close audit reaches zero tracked allocations after composing the separate CRT and Case ownership corrections; backdrop cleanup alone does not establish that result. No game asset or saved-pet format changes are involved.
