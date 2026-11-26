# Pregnant PetzInfo teardown leaks unborn appearance owners

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original PetzInfo destructor never releases the four unborn offspring appearances of a pregnant pet, and its cleanup block tests a pointer it has already cleared. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original PetzInfo destructor (`4d7d40..4d7ffd`) deletes the unborn genome
at `4d7df7` and clears its `+5bb90` pointer at `4d7dfc`. Its later cleanup block
at `4d7eb3` tests that already-cleared pointer. Even if reached, it treats
`+5bbb0`, which holds sex/status bytes, as an LnZ pointer. The complete body
never retires the four actual offspring appearance pointers at `+5bba0`,
`+5bba4`, `+5bba8` and `+5bbac`.

The regression builds a selected pregnancy payload from the test male cat's actual
serialized genome, LnZ and ancestry, then reads independent native owners.
Before correction, deleting that PetzInfo leaves the single restored offspring
appearance and its nested allocations: 397,156 bytes in 1,566 heap allocations.
This reproduces the ownership defect from original instructions and resource
payloads; it does not claim an instrumented Windows run or a natural conception.

[The corrected destructor](../../../../../web/petz/native-petz-info-destruction.js)
replaces the ineffective block with retirement of all four real offspring
slots. Each uses the existing complete LnZ destructor, then frees its allocation
and clears the slot only after success. Sex/status bytes remain unchanged.
Other teardown ordering and exception cleanup remain in place. A failure keeps
the failed and later slots owned and does not repeat an earlier release.

[Pregnancy reader regressions](../../../../../tests/petz/native-petz-info-pregnancy-reading.test.mjs)
verify byte-for-byte serialization/readback, independent owners and restoration
of the heap and stack baseline after deletion.
[Destructor regressions](../../../../../tests/petz/native-petz-info-destruction.test.mjs)
cover all four slots, unchanged sex/status bytes, zero count and a native release
failure. [Executable evidence](../../../../../tests/petz/test_native_petz_info_pregnancy_reading.py)
pins the complete original destructor and the erroneous clear/guard/address
sequence. Saved-file layouts and biological decisions are unchanged.
