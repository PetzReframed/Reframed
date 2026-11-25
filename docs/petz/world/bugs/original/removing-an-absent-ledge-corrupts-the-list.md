# Removing an absent ledge corrupts the room list

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original `Area::RemoveLedge` does not check that the ledge was found, so removing an absent ledge writes before the vector or makes its count negative. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Original `Area::RemoveLedge` (`Petz 5.exe` `0x4ae3c0..0x4ae41c`)
searches the room's borrowed ledge vector and uses index `-1` when the ledge
is absent. It then enters the normal removal path without checking that
result. With a nonempty list, `0x4ae3fc` writes one pointer before the vector;
with an empty list, `0x4ae414` changes its count from zero to minus one.
Removing the same ledge twice can therefore damage unrelated storage or the
room's subsequent ledge traversal.

`web/petz/native-area-ledge-registration.js` returns without changing the list when
the search misses. Successful removal still removes the first matching entry,
preserves order, retains capacity and leaves ownership with the caller.
`tests/petz/test_native_area_ledge_registration.py` checks the complete original
bodies and exact unchecked path. `tests/petz/native-area-ledge-registration.test.mjs`
covers absent and repeated removal, duplicates, growth, allocation failure and
borrowed ownership. This establishes the original function defect and its
component correction; a naturally occurring gameplay trigger has not been
observed. Save-file layouts are unchanged.
