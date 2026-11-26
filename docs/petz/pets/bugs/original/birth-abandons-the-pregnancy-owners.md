# Birth abandons the copied pregnancy owners

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

After delivery the original only clears the pregnancy pointers, so the genome, the ancestry and up to four appearances of the pregnancy stay allocated. This page gives the evidence in the original program, the port's correction and the checks that verify it.

After delivery, the original lifecycle birth arm (`4d129c..4d12e5`) calls
`4d1390` and then only stores zero into the pregnancy Genome pointer `+5bb90`,
the pregnancy ancestry `+5bb94`, the conception time `+5bb98` and flag
`+5bb9c`. The child factory (`57eb70`) has already deep-copied each of these
owners into the newborns: the genome copy at `57ec88`, the recursive ancestry
clone at `57ecee` and the LnZ assignment `4c7450` at `57ed49`. No instruction
in the arm, in `4d1390` or in `57eb70` destroys or frees the originals, and the
unborn LnZ slots `+5bba0..+5bbac` are not cleared. Every later consumer guards
those slots with the cleared Genome pointer, and the destructor's guard is
already ineffective (see
[Pregnant PetzInfo teardown](pregnant-pet-teardown-leaks-unborn-appearances.md)), so the genome, the ancestry and up to four
appearance aggregates remain allocated for the session. Each unborn aggregate
also keeps its prepared breed library alive. In the litter of the original test male and female cats,
this holds two modules per offspring. A later pregnancy overwrites the
stale slots.

[The lifecycle](../../../../../web/petz/native-pet-lifecycle.js)
retires those owners for shared-heap PetzInfo immediately after delivery and
before the original stores. It uses the existing complete LnZ aggregate destructor
(including descriptor libraries), Genome destruction and recursive ancestry
destruction, then frees each allocation and clears its slot. Delivery, notices,
child effects and the native field writes are unchanged. Trace records without
shared storage keep the original writes only. Saved-file layouts are unaffected:
the writer emits pregnancy data only while `+5bb90` is non-null.

[Lifecycle regressions](../../../../../tests/petz/native-pet-lifecycle.test.mjs)
deliver a child from real heap-backed Genome, ancestry and LnZ owners and verify
that heap diagnostics return exactly to the pre-pregnancy baseline.
[Executable evidence](../../../../../tests/petz/test_native_pet_lifecycle.py)
pins the arm's single `4d1390` call, its four zeroing stores and the absence
of any `+5bba0` access. The original-resource birth regression
(`tests/petz/native-pet-birth-original.test.mjs`) observes the effect: before the
correction, four breed-module acquisitions remained after every pet was retired.
