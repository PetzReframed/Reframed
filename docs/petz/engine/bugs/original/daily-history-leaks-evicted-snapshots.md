# Daily history evicts snapshots without freeing their storage

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

Once ten daily trait snapshots are kept, the original drops the oldest without freeing it, so every later day leaks 40 bytes of the pet's history. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original daily trait snapshot routine `0x4ee750..0x4ee8dd` allocates a
40-byte timestamp-and-traits record for each new local day. Once ten snapshots
are retained, `0x4ee7ab..0x4ee7d4` shifts nine pointers over the oldest pointer
without freeing its allocation. The history destructor `0x4ee490` owns and frees
the remaining snapshot records, but can no longer reach the discarded record.
Each subsequent eviction therefore leaks 40 bytes for that pet's history.

[Reframed's snapshot implementation](../../../../../web/petz/native-pet-history-snapshot.js)
frees the evicted record before shifting the remaining pointers. The ten-record
limit, ordering, saved fields and original day-of-year comparison are preserved.
This correction is verified in the snapshot module, including final history
destruction. That fixture explicitly populates and evicts daily snapshots; the
browser shutdown checks do not establish multi-day history behavior.

[Runtime regressions](../../../../../tests/petz/native-pet-history-snapshot.test.mjs)
create twelve daily snapshots, verify both evicted owners are freed, then run the
actual history destructor and verify all ten retained owners are freed.
[Original executable evidence](../../../../../tests/petz/test_native_pet_save_all.py)
pins the snapshot body, eviction branch, allocation size and owning destructor.
No `.pet`, `.dog` or `.cat` format changes are involved.
