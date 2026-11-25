# Carrying Case destruction loses downloaded thumbnails

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

When the original Case is destroyed it frees only the array of its downloaded thumbnails, so every thumbnail filmstrip leaks. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Case refresh at `4e4f06` captures the thumbnail count and pointer
array at `+3dd8` and `+3dd4`, then calls `42c660` to delete each Filmstrip before
reloading the list. Final Case destruction instead reaches `4e1103..4e1120`
and frees only the pointer array. Each surviving thumbnail retains its outer
336-byte Filmstrip and auxiliary script stack; shared sprite references are
also left outstanding.

[Reframed's Case destructor](../../../../../web/petz/native-case-destruction.js)
uses the same element ownership rule before freeing the final array. Elements
are deleted in forward order and cleared only after successful destruction.
The shared sprite cache remains owned by its separate process destructor.
[Regression tests](../../../../../tests/petz/native-case-destruction.test.mjs)
use actual Filmstrips, auxiliary stacks and shared sprite allocations, including
null entries and native/host failure prefixes.
[Original executable evidence](../../../../../tests/petz/test_native_case_destruction.py)
pins the complete final destructor, refresh ownership branch and element deletion
helper. This correction changes no asset or saved-pet format.

The allocation audit attributes 24 retained owners and 12,192 bytes to these
Case thumbnails. With this correction and the separate process-cache/static
owner cleanup composed, the bounded phase-2 offline Edge close reports zero
tracked heap/global allocations, locks and allocated bytes. That combined
result does not establish shutdown coverage after arbitrary sustained gameplay.
