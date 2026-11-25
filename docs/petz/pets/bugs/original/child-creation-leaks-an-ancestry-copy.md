# Child creation discards an allocated ancestry copy

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original child factory allocates and copies a 52-byte ancestry object and then overwrites the pointer, so the copy leaks at every birth. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original child factory at `57eb70..57f186` allocates a 52-byte ancestry object
at `57eca9` and invokes its copy constructor at `57ecd3`. The next instruction,
`57ecd8`, overwrites the returned pointer with the mother's PetzInfo. The unwind
scope is then disarmed, and `57ecee` independently creates a recursive ancestry
copy. Only that second result is published to the child's `field5bbb4` at
`57ed29`. The first object and its independently copied strings have no retained
owner or normal release path.

[The child factory](../../../../../web/petz/native-pet-child-factory.js)
omits the discarded shallow allocation and copy. The recursive clone, published
ancestry, gender selection, naming, roster insertion and save layout retain their
native behavior. Failure behavior inside the retained recursive clone is unchanged;
the removed allocation can no longer fail or leak.

[Allocation regressions](../../../../../tests/petz/native-pet-child-factory.test.mjs)
use the actual genome and ancestry copiers. For the tested leaf ancestry, successful
creation allocates exactly one 52-byte ancestry object, which the child owns. A
later LnZ failure retains that published object without an abandoned shallow copy;
a recursive-clone allocation failure leaves no 52-byte ancestry allocation.
[Executable evidence](../../../../../tests/petz/test_native_pet_child_factory.py)
pins the complete factory, its four exception scopes and the overwritten-result
sequence. This establishes the allocation defect and correction from source and
component execution; a complete original-save birth session is not yet validated.
