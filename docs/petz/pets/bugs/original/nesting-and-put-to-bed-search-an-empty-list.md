# Automatic nesting and put-to-bed searches use an empty candidate list

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original `nesting` and `putToBed` filters pass an empty candidate list to the nest selector, so an automatic search for a nest always fails. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original `nesting` and `putToBed` filters reject automatic nest acquisition
even when a qualifying scene object exists. This occurs in search mode 3 when the pet has an
attached partner, the shell permits the behavior, and the first target is absent.
An explicitly supplied qualifying nest follows a separate path.

In the original executable, `0x543f20..0x5443fc` constructs the predicate
`adjective 0 == 6`, `adjective 23 >= 75`, `adjective 8 >= 75`, then allocates an
empty candidate vector. At `0x544191..0x5441a0`, it passes that vector directly to
Pet virtual `+0x8e0` without populating it. The selector at
`0x57d8b0..0x57d916` returns null for a zero count, and the filter rejects the
result. Full-body binary checks and a regression of that empty-vector call
establish the failure; no inference about rendered animation is required.
The `putToBed` filter at `0x547450..0x547963` repeats the omission: its call at
`0x5476f5..0x547704` passes an empty vector to the same selector.

[The nesting filter](../../../../../web/petz/native-goal-nesting-filter.js) and
[put-to-bed filter](../../../../../web/petz/native-goal-put-to-bed-filter.js) fill the candidate
vector with the existing native scene query before calling
[the original selector](../../../../../web/petz/native-pet-nesting-target.js). It uses the
original predicate and recursive scene traversal, consistent with other native
scene-target searches. The selector retains its ordered ownership and target
eligibility checks. Reference ownership, partner lookup, priority and the
physiology gate retain their original behavior. Put-to-bed selection also retains
its infant-partner requirement, priority 98 and weight 100.

[Filter regressions](../../../../../tests/petz/native-goal-nesting-filter.test.mjs) exercise the
original empty-list failure and corrected acquisition using actual shared-heap
scene traversal, predicate evaluation and selection. They also cover unsuitable
and unavailable objects, an empty scene, explicit targets and exception cleanup.
[Selector regressions](../../../../../tests/petz/native-pet-nesting-target.test.mjs) check ordered
rejection and live vector changes. Original evidence is pinned in the
[filter](../../../../../tests/petz/test_native_goal_nesting_filter.py) and
[selector](../../../../../tests/petz/test_native_pet_nesting_target.py) source tests.
[Put-to-bed regressions](../../../../../tests/petz/native-goal-put-to-bed-filter.test.mjs) cover the
same original failure and repaired scene query, together with partner identity,
infant eligibility, supplied references and cleanup. Its
[full-body source check](../../../../../tests/petz/test_native_goal_put_to_bed_filter.py) pins the
original filter and descriptor.

The corrections enable eligible automatic nesting and put-to-bed requests.
Complete action execution remains an integration dependency. No `.pet`, `.dog` or `.cat`
layout changes are involved.
